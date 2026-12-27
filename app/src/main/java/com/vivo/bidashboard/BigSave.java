package com.vivo.bidashboard;

import android.content.ContentValues;
import android.content.Context;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;

import java.io.BufferedOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/** A large file out of a page goes to Downloads piece by piece: an Excel file with lakhs of rows never has to fit into the memory as one text. */
final class BigSave {
    private static final ConcurrentHashMap<String, BigSave> OPEN = new ConcurrentHashMap<>();
    private static final AtomicInteger NO = new AtomicInteger();
    final String name, type;
    Uri uri;
    private final Context c;
    private File file;
    private OutputStream out;
    private long at = System.currentTimeMillis();

    private BigSave(Context c, String name, String type) throws IOException {
        this.c = c; this.name = name; this.type = type;
        if (Build.VERSION.SDK_INT >= 29) {
            ContentValues v = new ContentValues(); v.put(MediaStore.MediaColumns.DISPLAY_NAME, name); v.put(MediaStore.MediaColumns.MIME_TYPE, type); v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS); v.put(MediaStore.MediaColumns.IS_PENDING, 1);
            uri = c.getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v); if (uri == null) throw new IOException("no file");
            OutputStream o = c.getContentResolver().openOutputStream(uri); if (o == null) throw new IOException("no file"); out = new BufferedOutputStream(o, 1 << 16);
        } else {
            File d = c.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS); if (d != null && !d.exists()) d.mkdirs();
            file = new File(d, name); out = new BufferedOutputStream(new FileOutputStream(file), 1 << 16);
        }
    }

    /** → the number of the file, or "" when it can't be created */
    static String begin(Context c, String raw, String type) {
        try {
            for (Map.Entry<String, BigSave> e : OPEN.entrySet()) if (System.currentTimeMillis() - e.getValue().at > 30 * 60000L) end(e.getKey(), false);   // left over from a page that was closed
            String name = raw == null ? "" : raw.replaceAll("[\\\\/:*?\"<>|]", "_").trim(); if (name.isEmpty()) name = "download";
            BigSave b = new BigSave(c.getApplicationContext(), name, type); String id = "f" + NO.incrementAndGet(); OPEN.put(id, b); return id;
        } catch (Throwable e) { return ""; }
    }

    static boolean add(String id, String b64) {
        BigSave b = id == null ? null : OPEN.get(id); if (b == null || b64 == null) return false;
        try { b.at = System.currentTimeMillis(); b.out.write(Base64.decode(b64, Base64.DEFAULT)); return true; } catch (Throwable e) { return false; }
    }

    /** ok = the file is complete. → the finished file, or null when it was given up */
    static BigSave end(String id, boolean ok) {
        BigSave b = id == null ? null : OPEN.remove(id); if (b == null) return null; boolean good = ok;
        try { b.out.close(); } catch (Throwable e) { good = false; }
        try {
            if (b.uri != null) { if (good) { ContentValues v = new ContentValues(); v.put(MediaStore.MediaColumns.IS_PENDING, 0); b.c.getContentResolver().update(b.uri, v, null, null); } else b.c.getContentResolver().delete(b.uri, null, null); }
            else if (!good && b.file != null) b.file.delete();
        } catch (Throwable ignored) { }
        return good ? b : null;
    }
}
