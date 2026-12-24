import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.*;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/**
 * vivo API rule kit — connect it ONCE; afterwards a rule tested and published in the BI tool works for every partner without new code.
 * vivo 接口规则组件 —— 只需接入一次；之后在 BI 工具中测试并发布的规则对所有合作方生效，无需再次开发。
 *
 *   VivoRuleKit kit = new VivoRuleKit(feedUrl, feedKey, signSecret, Paths.get("/data/emi/rules.json")).start();
 *   kit.before(req, facts, now)   after authentication, before the business checks   → null or {errorCode, message, partnerMessage}
 *   kit.skip(req, facts, now)     names of the present checks to skip for this request
 *   kit.alreadyDone(req, facts, now)   true = answer success, change nothing
 *   kit.after(req, facts, now)    after all present checks, before saving            → null or {…}
 *   kit.text(error, req, facts, now)   new text for one of the present errors, or null
 *
 * req   = the request fields + "api" (last part of the URL / SOAP operation).   facts = what is known about the IMEI (names: see the document); leave out what isn't known.
 * now   = India time.
 * SAFE BY DESIGN: no feed, a wrong signature, an unknown field or any exception → no rule applies and today's logic runs. kit.enabled = false switches every rule off at once.
 * Java 8+, no libraries.
 */
public final class VivoRuleKit {
    public volatile boolean enabled = true;
    private volatile List<Map<String, Object>> rules = Collections.emptyList();
    private volatile long version = 0;
    private final String url, key, secret; private final Path cache;

    public VivoRuleKit(String url, String key, String signSecret, Path cacheFile) { this.url = url; this.key = key; this.secret = signSecret; this.cache = cacheFile; }

    /** Loads the last good copy from disk, then asks the feed every minute. */
    public VivoRuleKit start() {
        try { if (cache != null && Files.exists(cache)) load(new String(Files.readAllBytes(cache), StandardCharsets.UTF_8)); } catch (Exception e) { log("cache", e); }
        Thread t = new Thread(() -> { while (true) { try { refresh(); } catch (Exception e) { log("feed", e); } try { Thread.sleep(60_000); } catch (InterruptedException e) { return; } } }, "vivo-rule-kit");
        t.setDaemon(true); t.start(); return this;
    }
    private void refresh() throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection(); c.setConnectTimeout(5000); c.setReadTimeout(8000); c.setRequestMethod("POST"); c.setDoOutput(true);
        c.setRequestProperty("Content-Type", "application/json"); c.setRequestProperty("X-BI-App", "1");
        try (OutputStream o = c.getOutputStream()) { o.write(("{\"app\":\"admin\",\"action\":\"alg-p-rules\",\"key\":\"" + key + "\",\"have\":" + version + "}").getBytes(StandardCharsets.UTF_8)); }
        if (c.getResponseCode() != 200) return; Scanner s = new Scanner(c.getInputStream(), "UTF-8").useDelimiter("\\A"); String body = s.hasNext() ? s.next() : ""; s.close();
        if (load(body) && cache != null) { Path tmp = cache.resolveSibling(cache.getFileName() + ".tmp"); Files.write(tmp, body.getBytes(StandardCharsets.UTF_8)); Files.move(tmp, cache, StandardCopyOption.REPLACE_EXISTING); }
    }
    /** Takes a feed answer {data:"…rules JSON as text…", sig:"HMAC-SHA256 of data"}. true = new rules are active. */
    public synchronized boolean load(String body) throws Exception {
        Map<String, Object> m = map(parse(body)); Object d = m.get("data"); if (!(d instanceof String)) return false;   // "nothing new"
        if (!hmac(secret, (String) d).equals(m.get("sig"))) { log("signature is wrong — the rules are ignored", null); return false; }
        Map<String, Object> f = map(parse((String) d)); long v = num(f.get("version")) == null ? 0 : num(f.get("version")).longValue(); if (v < version) return false;
        List<Map<String, Object>> L = new ArrayList<>(); for (Object r : list(f.get("rules"))) L.add(map(r)); L.sort(Comparator.comparingDouble(r -> num(r.get("prio")) == null ? 100 : num(r.get("prio")))); rules = Collections.unmodifiableList(L); version = v; return true;
    }
    public long version() { return version; }

    // ---------- hooks ----------
    public Map<String, Object> before(Map<String, ?> req, Map<String, ?> facts, LocalDateTime now) { return reject("before", req, facts, now); }
    public Map<String, Object> after(Map<String, ?> req, Map<String, ?> facts, LocalDateTime now) { return reject("after", req, facts, now); }
    public Set<String> skip(Map<String, ?> req, Map<String, ?> facts, LocalDateTime now) { Set<String> s = new TreeSet<>(); for (Map<String, Object> r : hit("skip", req, facts, now)) for (Object c : list(map(r.get("then")).get("checks"))) s.add(String.valueOf(c)); return s; }
    public boolean alreadyDone(Map<String, ?> req, Map<String, ?> facts, LocalDateTime now) { return !hit("pass", req, facts, now).isEmpty(); }
    public String text(String error, Map<String, ?> req, Map<String, ?> facts, LocalDateTime now) { for (Map<String, Object> r : hit("message", req, facts, now)) { Map<String, Object> t = map(r.get("then")); if (String.valueOf(t.get("on")).equals(error)) return str(t.get("msg")); } return null; }
    private Map<String, Object> reject(String at, Map<String, ?> req, Map<String, ?> facts, LocalDateTime now) {
        for (Map<String, Object> r : hit("reject", req, facts, now)) { Map<String, Object> t = map(r.get("then")); String a = str(t.get("at")); if (!(a == null || a.isEmpty() ? "after" : a).equals(at)) continue;
            Map<String, Object> o = new LinkedHashMap<>(); o.put("rule", str(r.get("id"))); o.put("errorCode", str(t.get("code"))); o.put("status", str(t.get("status"))); o.put("message", str(t.get("msg"))); String p = str(t.get("pmsg")); o.put("partnerMessage", p == null || p.isEmpty() ? str(t.get("msg")) : p); return o; }
        return null;
    }
    private List<Map<String, Object>> hit(String what, Map<String, ?> req, Map<String, ?> facts, LocalDateTime now) {
        List<Map<String, Object>> out = new ArrayList<>(); if (!enabled) return out;
        for (Map<String, Object> r : rules) try { if (what.equals(str(map(r.get("then")).get("do"))) && match(r, req, facts, now)) out.add(r); } catch (RuntimeException e) { log("rule " + r.get("id"), e); }   // a broken rule never stops a request
        return out;
    }

    // ---------- does a rule apply? ----------
    static boolean match(Map<String, Object> r, Map<String, ?> q, Map<String, ?> f, LocalDateTime now) {
        String api = str(q.get("api")); boolean in = false; for (Object a : list(r.get("apis"))) if (String.valueOf(a).equalsIgnoreCase(api)) in = true; if (!in) return false;
        if (!scope(r.get("partners"), rq(q, "companyName"))) return false;
        if (!scope(r.get("states"), or(str(f.get("state")), rq(q, "stateCode")))) return false;
        if (!scope(r.get("models"), or(str(f.get("model")), rq(q, "modelName")))) return false;
        LocalDateTime a = time(r.get("from")), b = time(r.get("to")); if (a != null && now.isBefore(a)) return false;
        if (b != null && !now.isBefore(str(r.get("to")).contains(":") ? b : b.plusDays(1))) return false;
        if ("new".equals(r.get("old")) && a != null) { LocalDateTime bd = time(f.get("blockDate")); if (bd != null && bd.isBefore(a)) return false; }
        List<Object> W = list(r.get("when")); if (W.isEmpty()) return true; boolean h24 = "h24".equals(r.get("days")), unknown = false;
        for (Object g : W) { boolean no = false, un = false; for (Object c : list(g)) { Boolean x = cond(map(c), q, f, now, h24); if (x == null) un = true; else if (!x) { no = true; break; } } if (no) continue; if (!un) return true; unknown = true; }
        return unknown && "apply".equals(r.get("unknown"));
    }
    static Boolean cond(Map<String, Object> c, Map<String, ?> q, Map<String, ?> f, LocalDateTime now, boolean h24) {
        String id = str(c.get("f")), op = str(c.get("op")); Object v = value(id, q, f, now, h24), w = c.get("v");
        if ("empty".equals(op)) return v == null; if ("filled".equals(op)) return v != null; if (v == null) { String own = "daysAct".equals(id) || "actDate".equals(id) ? "activated" : "daysUpload".equals(id) || "uploadDate".equals(id) ? "uploaded" : "daysBlock".equals(id) || "blockDate".equals(id) ? "blocked" : null; return own != null && Boolean.FALSE.equals(value(own, q, f, now, h24)) ? Boolean.FALSE : null; }   // not activated: "activated N days ago" is simply not true
        if ("is".equals(op)) return bool(v).equals(bool(w));
        if ("after".equals(op) || "before".equals(op)) { LocalDateTime x = time(v), d = time(w); return x == null || d == null ? null : "after".equals(op) ? !x.isBefore(d) : x.isBefore(d); }
        if ("in".equals(op) || "notin".equals(op) || "contains".equals(op) || "starts".equals(op)) { String x = norm(str(v)); boolean any = false; for (Object o : list(w)) { String y = norm(str(o)); if ("contains".equals(op) ? x.contains(y) : "starts".equals(op) ? x.startsWith(y) : x.equals(y)) any = true; } return "notin".equals(op) ? !any : any; }
        Double n = num(v), a = num(w), b = num(c.get("v2")); if (n == null || a == null) return null;
        switch (op) { case ">": return n > a; case ">=": return n >= a; case "<": return n < a; case "<=": return n <= a; case "=": return n.doubleValue() == a.doubleValue(); case "!=": return n.doubleValue() != a.doubleValue(); case "between": return b == null ? null : a <= b ? n >= a && n <= b : n >= a || n <= b; default: throw new IllegalArgumentException("unknown operator " + op); }
    }
    /** a fact or request value; null = not known */
    static Object value(String id, Map<String, ?> q, Map<String, ?> f, LocalDateTime now, boolean h24) {
        if (id.startsWith("r.")) { String s = rq(q, id.substring(2)); return s == null || s.isEmpty() ? null : id.equals("r.financeAmount") ? num(s) : s; }
        Object v = f.get(id); if (v != null && !"".equals(v) && !id.startsWith("days")) return id.endsWith("Date") ? time(v) : v;
        switch (id) {
            case "modelOk": return same(str(f.get("model")), rq(q, "modelName"));
            case "uploaded": if (has(f.get("uploadDate"))) return true; { String s = str(f.get("stock")); return "retailer".equals(s) || "store".equals(s) ? Boolean.TRUE : "hq".equals(s) || "agent".equals(s) ? Boolean.FALSE : null; }
            case "dealerOk": return Boolean.FALSE.equals(value("uploaded", q, f, now, h24)) ? null : same(str(f.get("dealer")), rq(q, "dealerCode"));
            case "activated": return has(f.get("actDate")) ? Boolean.TRUE : null;
            case "samePartner": return Boolean.FALSE.equals(f.get("blocked")) ? null : same(str(f.get("blockedBy")), rq(q, "companyName"));
            case "daysAct": return days(time(f.get("actDate")), now, h24);
            case "daysBlock": return days(time(f.get("blockDate")), now, h24);
            case "daysUpload": return days(time(f.get("uploadDate")), now, h24);
            case "finPct": { Double a = num(rq(q, "financeAmount")), p = num(f.get("price")); return a == null || p == null || p <= 0 ? null : (Object) (a / p * 100); }
            case "hour": return (double) now.getHour();
            default: return null;
        }
    }
    static Double days(LocalDateTime d, LocalDateTime now, boolean h24) { return d == null ? null : h24 ? ChronoUnit.SECONDS.between(d, now) / 86400.0 : (double) ChronoUnit.DAYS.between(d.toLocalDate(), now.toLocalDate()); }
    static boolean scope(Object s, String v) { Map<String, Object> m = map(s); String mode = str(m.get("mode")); List<Object> L = list(m.get("list")); if (mode == null || "all".equals(mode) || L.isEmpty()) return true; boolean hit = false; for (Object o : L) if (norm(str(o)).equals(norm(v))) hit = true; return "only".equals(mode) == hit; }
    /** old SOAP names of the same field */
    static String rq(Map<String, ?> q, String k) { String[] n = "companyName".equals(k) ? new String[] { k, "strUID", "userID" } : "dealerCode".equals(k) ? new String[] { k, "dealercode" } : "stateCode".equals(k) ? new String[] { k, "statecode" } : new String[] { k }; for (String x : n) if (q.get(x) != null) return String.valueOf(q.get(x)); return null; }
    static Boolean same(String a, String b) { return a == null || b == null || a.isEmpty() || b.isEmpty() ? null : norm(a).equals(norm(b)); }
    static String norm(String s) { return s == null ? "" : s.toLowerCase(Locale.ROOT).replaceAll("^vivo\\s+", "").replaceAll("[\\s\\-_]+", ""); }
    static boolean has(Object o) { return o != null && !"".equals(o); }
    static String or(String a, String b) { return a == null || a.isEmpty() ? b : a; }
    static String str(Object o) { return o == null ? null : o instanceof Double && ((Double) o) == Math.rint((Double) o) ? String.valueOf(((Double) o).longValue()) : String.valueOf(o); }
    static Boolean bool(Object o) { return o instanceof Boolean ? (Boolean) o : "true".equalsIgnoreCase(String.valueOf(o)); }
    static Double num(Object o) { if (o instanceof Number) return ((Number) o).doubleValue(); if (o == null) return null; try { return Double.valueOf(String.valueOf(o).replace(",", "").trim()); } catch (NumberFormatException e) { return null; } }
    static LocalDateTime time(Object o) {   // LocalDateTime, or "2026-12-24", "2026-12-24 10:30", "2026-12-24 10:30:05" (India time)
        if (o instanceof LocalDateTime) return (LocalDateTime) o; if (o == null || String.valueOf(o).trim().isEmpty()) return null; String s = String.valueOf(o).trim().replace('T', ' ').replace('/', '-'); LocalDate d = LocalDate.parse(s.substring(0, 10));
        String[] t = s.length() > 11 ? s.substring(11).split("[:.]") : new String[0]; return d.atTime(t.length > 0 ? Integer.parseInt(t[0]) : 0, t.length > 1 ? Integer.parseInt(t[1]) : 0, t.length > 2 ? Integer.parseInt(t[2]) : 0);
    }
    @SuppressWarnings("unchecked") static Map<String, Object> map(Object o) { return o instanceof Map ? (Map<String, Object>) o : Collections.<String, Object>emptyMap(); }
    @SuppressWarnings("unchecked") static List<Object> list(Object o) { return o instanceof List ? (List<Object>) o : Collections.emptyList(); }
    static String hmac(String secret, String data) throws Exception { Mac m = Mac.getInstance("HmacSHA256"); m.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256")); StringBuilder b = new StringBuilder(); for (byte x : m.doFinal(data.getBytes(StandardCharsets.UTF_8))) b.append(String.format("%02x", x)); return b.toString(); }
    private static void log(String s, Exception e) { System.err.println("[vivo-rule-kit] " + s + (e == null ? "" : ": " + e)); }

    // ---------- a small JSON reader (so no library is needed) ----------
    static Object parse(String s) { P p = new P(s); Object o = p.val(); p.ws(); if (p.i != s.length()) throw new IllegalArgumentException("JSON: extra text at " + p.i); return o; }
    private static final class P {
        final String s; int i = 0; P(String s) { this.s = s; }
        void ws() { while (i < s.length() && Character.isWhitespace(s.charAt(i))) i++; }
        Object val() {
            ws(); char c = s.charAt(i);
            if (c == '{') { i++; Map<String, Object> m = new LinkedHashMap<>(); ws(); if (s.charAt(i) == '}') { i++; return m; } while (true) { ws(); String k = text(); ws(); need(':'); m.put(k, val()); ws(); if (s.charAt(i) == ',') { i++; continue; } need('}'); return m; } }
            if (c == '[') { i++; List<Object> l = new ArrayList<>(); ws(); if (s.charAt(i) == ']') { i++; return l; } while (true) { l.add(val()); ws(); if (s.charAt(i) == ',') { i++; continue; } need(']'); return l; } }
            if (c == '"') return text(); if (s.startsWith("true", i)) { i += 4; return true; } if (s.startsWith("false", i)) { i += 5; return false; } if (s.startsWith("null", i)) { i += 4; return null; }
            int a = i; while (i < s.length() && "+-0123456789.eE".indexOf(s.charAt(i)) >= 0) i++; return Double.valueOf(s.substring(a, i));
        }
        void need(char c) { if (s.charAt(i) != c) throw new IllegalArgumentException("JSON: " + c + " expected at " + i); i++; }
        String text() { need('"'); StringBuilder b = new StringBuilder(); while (true) { char c = s.charAt(i++); if (c == '"') return b.toString(); if (c != '\\') { b.append(c); continue; } c = s.charAt(i++); switch (c) { case 'n': b.append('\n'); break; case 't': b.append('\t'); break; case 'r': b.append('\r'); break; case 'b': b.append('\b'); break; case 'f': b.append('\f'); break; case 'u': b.append((char) Integer.parseInt(s.substring(i, i + 4), 16)); i += 4; break; default: b.append(c); } } }
    }
}
