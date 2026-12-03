# Video manual script: chapters → steps. Each step: optional actions, pointer target, English + Chinese caption.
# target: "css:<selector>" or visible text. tap=True shows a tap ripple (the next step usually shows the result).
C = []
def ch(key, icon, en, zh, en_sub, zh_sub, steps): C.append(dict(key=key, icon=icon, en=en, zh=zh, en_sub=en_sub, zh_sub=zh_sub, steps=steps))
def s(at, en, zh, do=(), tap=False, hold=None): return dict(at=at, en=en, zh=zh, do=list(do), tap=tap, hold=hold)

ch("open", "🔗", "Open the shared link", "打开共享链接", "One link opens all 9 tools — no login needed", "一个链接即可打开全部 9 个工具，无需登录", [
 s("You have been given access", "Open the link (or scan its QR code). The page lists the tools this link opens.", "打开链接（或扫描二维码）。页面会列出此链接可打开的工具。", do=[("link",)]),
 s("All-India view", "All-India view · view only — data of every state, nothing can be changed.", "全印度视图 · 只读——可查看所有邦的数据，不能修改。"),
 s("💳 Affordability", "These 9 tools open with this link: Affordability, Partner portals, Payout target planner …", "此链接可打开 9 个工具：Affordability、Partner portals、Payout target planner……", do=[("scroll", "Partner portals")]),
 s("📜 Scheme policies", "… Retailer payouts, Retailer portal, Rewards Hub, Scheme assistant, Scheme calculator and Scheme policies.", "……Retailer payouts、Retailer portal、Rewards Hub、Scheme assistant、Scheme calculator 和 Scheme policies。"),
 s("css:#view button.btn", "Tap the big Open button.", "点击下方的 Open 大按钮。", do=[("scroll", "css:#view button.btn")], tap=True),
 s("css:#bi-link-pill", "The first tool opens. The pill at the bottom shows the tool you are in — tap it to switch.", "首先打开第一个工具。底部的标签显示当前工具——点击即可切换。", do=[("clickcss", "#view button.btn"), ("wait", 3000), ("top",)], tap=True),
 s("css:.bi-link-menu, #bi-link-menu", "The tool menu: tap any tool to open it. Do this to move between all 9 tools.", "工具菜单：点击任一工具即可打开。用它在 9 个工具之间切换。", do=[("clickcss", "#bi-link-pill"), ("wait", 900)]),
])
ch("aff", "💳", "Affordability", "购机优惠 (Affordability)", "Price, EMI, exchange, V-Shield & ABB offers for every vivo model", "每款 vivo 机型的价格、分期、以旧换新、V-Shield 和 ABB 优惠", [
 s("💳 Find offers", "Tabs at the top: Find offers, Compare, State-wise, Reports.", "顶部标签页：查找优惠、对比、分邦、报告。", do=[("goto", "affordability")]),
 s("css:input", "Find offers: type a model name, e.g. V60.", "查找优惠：输入机型名称，例如 V60。", do=[("fill", "input", "V60"), ("wait", 1000)]),
 s("from ₹32,990", "Pick the model from the list.", "从列表中选择机型。", do=[("fill", "input", "V60"), ("wait", 600)], tap=True),
 s("₹32,990", "The model page: variants, colours, price and every running offer.", "机型页面：版本、颜色、价格及所有在售优惠。", do=[("fill", "input", "V60"), ("wait", 600), ("clicktext", "from ₹32,990"), ("wait", 2500), ("top",)]),
 s("Bajaj Finserv", "Offers are grouped: No Cost EMI by partner (Bajaj, Pine Labs, banks), exchange, upgrade, V-Shield and ABB.", "优惠分组显示：各合作方的免息分期（Bajaj、Pine Labs、银行）、以旧换新、升级、V-Shield 和 ABB。", do=[("scrolltext", "Bajaj Finserv")]),
 s("⚖️ Compare", "Compare: put 2 or 3 models side by side.", "对比：将 2–3 款机型并排比较。", do=[("clicktext", "⚖️ Compare"), ("wait", 1200), ("top",)], tap=True),
 s("css:input", "Add models here — price, variants, the best No Cost EMI, exchange, V-Shield and ABB line up in columns.", "在此添加机型——价格、版本、最佳免息分期、以旧换新、V-Shield 和 ABB 按列对齐。", do=[("cmp",)]),
 s("🗺️ State-wise", "State-wise: what each state is seeing in market.", "分邦：各邦市场上的优惠情况。", do=[("clicktext", "🗺️ State-wise"), ("wait", 1500), ("top",)], tap=True),
 s("States reporting", "Totals: states reporting, offers reported, verified and models. Filter by model and offer type, or compare two states.", "汇总：上报邦数、上报优惠数、已核实数和机型数。可按机型和优惠类型筛选，或对比两个邦。"),
 s("Bihar", "Below, every state's offers are listed with partner, amount and date. Export to Excel at the end.", "下方按邦列出每条优惠的合作方、金额和日期。末尾可导出 Excel。", do=[("scrolltext", "Bihar")]),
 s("📋 Reports", "Reports: every offer reported from the market, shared with all states.", "报告：市场上报的所有优惠，所有邦共享。", do=[("clicktext", "📋 Reports"), ("wait", 1500), ("top",)], tap=True),
 s("Reports", "Filter by state, offer type and report; search by model, partner or text. Each card shows model, partner, amount, state and validity.", "可按邦、优惠类型和报告筛选；按机型、合作方或文字搜索。每张卡片显示机型、合作方、金额、邦和有效期。", do=[("scrolltext", "Verified")]),
])
ch("portals", "🔗", "Partner portals", "合作方门户 (Partner portals)", "All partner websites in one place — open inside the app, signed in", "所有合作方网站集中一处——在应用内打开并自动登录", [
 s("🔗 Portals", "Partner portals: every partner website as a tile, grouped by type.", "合作方门户：每个合作方网站以图块显示，按类型分组。", do=[("goto", "portals")]),
 s("Search partner", "Search a partner by name or type.", "按名称或类型搜索合作方。"),
 s("Bajaj Finserv", "Groups: EMI (Bajaj, HDB, Pine Labs, TVS Credit) …", "分组：分期（Bajaj、HDB、Pine Labs、TVS Credit）……"),
 s("Cashify", "… Exchange, Protection (V-Shield), Upgrade and Buyback.", "……以旧换新、保障（V-Shield）、升级和回购。", do=[("scrolltext", "Exchange")]),
 s("How sign-in works", "Tap a tile to open the partner site inside the app. ⚡ = signs you in automatically; 🔑 = your saved login is filled in.", "点击图块即可在应用内打开合作方网站。⚡ = 自动登录；🔑 = 自动填入已保存的登录信息。", do=[("scrolltext", "How sign-in works")]),
 s("⚙️ Manage", "Manage (HO): add partners, set the sign-in type, and save for everyone.", "管理（总部）：添加合作方、设置登录方式并为所有人保存。", do=[("clicktext", "⚙️ Manage"), ("wait", 1200), ("top",)], tap=True),
 s("Bajaj Finserv", "Each partner: address, sign-in type, ↑ to reorder, Edit to change.", "每个合作方：网址、登录方式，↑ 调整顺序，Edit 编辑。"),
])
ch("planner", "🎯", "Payout target planner", "奖励目标规划 (Payout target planner)", "Set the payout you want — see exactly what to sell", "设定想要的奖励金额——明确需要卖什么", [
 s("🎯 Plan", "Plan: work backwards from the payout you want to earn.", "规划：从想获得的奖励金额倒推。", do=[("goto", "payplanner")]),
 s("📚 Schemes", "Step 1 · Schemes: upload scheme letters (PDF, photo, Excel, Word), pick from Scheme policies, or add a published scheme.", "第 1 步 · 方案：上传方案函（PDF、照片、Excel、Word），从 Scheme policies 选择，或添加已发布方案。"),
 s("💰 Target payout", "Step 2 · Target payout: amount you want and days left to sell.", "第 2 步 · 目标奖励：想要的金额和剩余销售天数。"),
 s("Work out what to sell", "Tap Work out what to sell — AI returns volume, value and model-wise targets with an action plan.", "点击 Work out what to sell——AI 给出销量、销售额、分机型目标和行动计划。", tap=True),
 s("📁 My plans", "My plans: saved plans to open again.", "我的计划：已保存的计划，可再次打开。", do=[("clicktext", "📁 My plans"), ("wait", 1000)], tap=True),
])
ch("rpay", "💼", "Retailer payouts", "零售商奖励 (Retailer payouts)", "Scheme-wise payouts, total payout and payments for every retailer", "每个零售商的分方案奖励、总奖励和付款", [
 s("👥 Retailers", "Tabs: Retailers, Calculate, Batches, Payments.", "标签页：零售商、计算、批次、付款。", do=[("goto", "retailerpay")]),
 s("Total payouts", "Retailers: totals for retailers, total payout, paid and still to be paid; search a retailer by ID, name or city.", "零售商：零售商数、总奖励、已付和待付；按 ID、名称或城市搜索零售商。"),
 s("🧮 Calculate", "Calculate: three steps.", "计算：三个步骤。", do=[("clicktext", "🧮 Calculate"), ("wait", 1200), ("top",)], tap=True),
 s("📚 Scheme letters", "1 · Upload one or several scheme letters — AI turns each into payout rules.", "1 · 上传一个或多个方案函——AI 将每个方案转为奖励规则。"),
 s("👥 Retailer numbers", "2 · Download the template, fill targets and achievements, upload it.", "2 · 下载模板，填写目标和达成，上传。"),
 s("Calculate payouts", "3 · Calculate: every scheme runs on every retailer; the breakup is kept for the PDF letter.", "3 · 计算：每个方案对每个零售商运行；明细保留用于 PDF 奖励函。"),
 s("📦 Batches", "Batches: your payout template and every payout batch.", "批次：奖励模板和所有奖励批次。", do=[("clicktext", "📦 Batches"), ("wait", 1200), ("top",)], tap=True),
 s("October festive booster", "Tap a batch to open it.", "点击批次打开。", do=[("scrolltext", "October festive booster")], tap=True),
 s("Total net payout", "Batch: total net payout, retailers, schemes and lines that don't add up; Excel, Send to all retailers, retailer-wise lines.", "批次：净奖励总额、零售商、方案、不一致行；可导出 Excel、发送给所有零售商，并查看各零售商明细。", do=[("clicktext", "October festive booster"), ("wait", 2000), ("top",)]),
 s("🏦 Payments", "Payments: upload bank / UPI transfers and credit notes — each retailer's balance shows what is still due.", "付款：上传银行/UPI 转账和贷记单——每个零售商的余额显示仍应付金额。", do=[("goto", "retailerpay"), ("clicktext", "🏦 Payments"), ("wait", 1000)], tap=True),
])
ch("rtp", "🏬", "Retailer portal", "零售商门户 (Retailer portal)", "Schemes, payouts, business, launches and help — everything for a retailer", "方案、奖励、业务、新品和帮助——零售商所需一切", [
 s("💬 Queries", "Top tiles: Queries, Announcements, Upload data, Orders, IMEI query, Ordering rules.", "顶部图块：咨询、公告、数据上传、订单、IMEI 查询、订货规则。", do=[("goto", "retailerportal")]),
 s("Search retailer", "Search a retailer by ID or city, then tap it.", "按 ID 或城市搜索零售商，然后点击。"),
 s("Shree Mobiles", "Tap a retailer to see the retailer's own page.", "点击零售商查看其专属页面。", tap=True),
 s("🏠 Overview", "Retailer page: Ask AI, Raise a query, Share with retailer; tabs Overview, Business, Reports, Stock & IMEI, Offers, Order, Schemes, Rewards, Payouts, News, Help.", "零售商页面：问 AI、提交咨询、分享给零售商；标签页：概览、业务、报告、库存与 IMEI、优惠、订货、方案、积分、奖励、新闻、帮助。", do=[("clicktext", "Shree Mobiles"), ("wait", 2500), ("top",)]),
 s("SALES · NOV 26", "Overview: sales, purchase, stock in hand and total payout; tap a tile for model-wise details.", "概览：销量、进货、库存和总奖励；点击图块查看分机型详情。"),
 s("Stock alerts", "AI business summary, stock alerts and running schemes.", "AI 业务摘要、库存提醒和进行中的方案。", do=[("scrolltext", "Stock alerts")]),
 s("📊 Business", "Business tab: month-wise sales and purchase.", "业务标签：按月的销量和进货。", do=[("clicktext", "📊 Business"), ("wait", 1500), ("top",)], tap=True),
 s("📦 Stock & IMEI", "Stock & IMEI: stock by model and IMEI lookup.", "库存与 IMEI：分机型库存和 IMEI 查询。", do=[("clicktext", "📦 Stock & IMEI"), ("wait", 1500), ("top",)], tap=True),
 s("🎯 Schemes", "Schemes: running schemes with letter, plan targets and work out payout.", "方案：进行中的方案，可查看方案函、规划目标和计算奖励。", do=[("clicktext", "🎯 Schemes"), ("wait", 1500), ("top",)], tap=True),
 s("💰 Payouts", "Payouts: payout statements; Rewards, News and Help work the same way.", "奖励：奖励明细；积分、新闻和帮助的用法相同。", do=[("clicktext", "💰 Payouts"), ("wait", 1500), ("top",)], tap=True),
])
ch("rhub", "🏆", "Retailer Rewards Hub", "零售商积分中心 (Rewards Hub)", "Clubs, reward points and vouchers for retailers", "面向零售商的俱乐部、积分和代金券", [
 s("📍 Bihar", "Rewards Hub: one program per state — pick the state here. LIVE shows the running version.", "积分中心：每个邦一个计划——在此选择邦。LIVE 表示正在运行的版本。", do=[("goto", "rhub")]),
 s("📊 Dashboard", "12 tabs from Dashboard to Retailer view.", "共 12 个标签页，从仪表板到零售商视图。"),
 s("Members / retailers", "Dashboard: members, points issued, points redeemed and outstanding liability.", "仪表板：会员数、发放积分、兑换积分和未兑付负债。"),
 s("Points by month", "Charts: points by month, club mix, points by rule and top vouchers.", "图表：按月积分、俱乐部构成、按规则积分和热门代金券。", do=[("scrolltext", "Points by month")]),
 s("⚙️ Program", "Program: budget, point value and program settings.", "计划：预算、积分价值和计划设置。", do=[("clicktext", "⚙️ Program"), ("wait", 1200), ("top",)], tap=True),
 s("✨ AI setup", "AI setup: describe the program in words — AI drafts clubs, rules and vouchers.", "AI 设置：用文字描述计划——AI 起草俱乐部、规则和代金券。", do=[("clicktext", "✨ AI setup"), ("wait", 1200), ("top",)], tap=True),
 s("🏅 Clubs", "Clubs: Silver, Gold, Platinum, Diamond with entry rules and benefits.", "俱乐部：银、金、铂金、钻石，含入会规则和权益。", do=[("clicktext", "🏅 Clubs"), ("wait", 1200), ("top",)], tap=True),
 s("📐 Earning rules", "Earning rules: points per ₹ value, monthly target slabs, bonuses and streaks.", "积分规则：每卢比积分、月度目标阶梯、奖励和连续达成。", do=[("clicktext", "📐 Earning rules"), ("wait", 1200), ("top",)], tap=True),
 s("🎁 Vouchers", "Vouchers: gift cards and products retailers can redeem, with stock.", "代金券：零售商可兑换的礼品卡和产品，含库存。", do=[("clicktext", "🎁 Vouchers"), ("wait", 1200), ("top",)], tap=True),
 s("✅ Tasks", "Tasks: bonus tasks retailers complete for extra points.", "任务：零售商完成可获额外积分的任务。", do=[("clicktext", "✅ Tasks"), ("wait", 1200), ("top",)], tap=True),
 s("▶️ Run & simulate", "Run & simulate: test the rules on a month before running them.", "运行与模拟：正式运行前用某月数据测试规则。", do=[("clicktext", "▶️ Run & simulate"), ("wait", 1200), ("top",)], tap=True),
 s("👥 Retailers", "Retailers: each retailer's club, points and history.", "零售商：每个零售商的俱乐部、积分和历史。", do=[("clicktext", "👥 Retailers"), ("wait", 1200), ("top",)], tap=True),
 s("🧾 Redemptions", "Redemptions: approve or reject voucher requests.", "兑换：批准或拒绝代金券申请。", do=[("clicktext", "🧾 Redemptions"), ("wait", 1200), ("top",)], tap=True),
 s("🛡 Approval & history", "Approval & history: versions, approvals and rollback.", "审批与历史：版本、审批和回滚。", do=[("clicktext", "🛡 Approval & history"), ("wait", 1200), ("top",)], tap=True),
 s("👁 Retailer view", "Retailer view: exactly what a retailer sees in the app.", "零售商视图：零售商在应用中看到的内容。", do=[("clicktext", "👁 Retailer view"), ("wait", 1500), ("top",)], tap=True),
])
ch("scha", "🎯", "Scheme assistant (AI)", "方案助手 (Scheme assistant)", "Upload a scheme letter — AI explains targets, actions and payout", "上传方案函——AI 讲解目标、行动和奖励", [
 s("📂 New / upload", "New / upload: choose a scheme file, pick from Scheme policies, or paste the text.", "新建/上传：选择方案文件、从 Scheme policies 选取，或粘贴文字。", do=[("goto", "schemeassist")]),
 s("Explain pasted text", "Tap Explain — AI reads the letter in any format.", "点击 Explain——AI 可读取任何格式的方案函。"),
 s("📑 Schemes", "Schemes: every explained scheme.", "方案：所有已讲解的方案。", do=[("clicktext", "📑 Schemes"), ("wait", 1200)], tap=True),
 s("November sell-out booster", "Tap a scheme to open it.", "点击方案打开。", tap=True),
 s("Targets", "AI explanation: who it is for, targets, what to do and how the payout is paid.", "AI 讲解：适用对象、目标、需要做什么以及奖励如何发放。", do=[("clicktext", "November sell-out booster"), ("wait", 2500), ("scrolltext", "Targets")]),
 s("css:input", "Type your numbers (units, days) to see your payout.", "输入你的数字（台数、天数）即可看到奖励。", do=[("scroll", "css:input")]),
])
ch("scalc", "🧮", "Scheme payout calculator", "方案奖励计算器 (Scheme calculator)", "Read the circular, set the rules, import retailers, get payouts", "读取通知、设置规则、导入零售商、得出奖励", [
 s("Rules", "Four steps: Read scheme, Rules, Retailers, Results.", "四个步骤：读取方案、规则、零售商、结果。", do=[("goto", "schemecalc")]),
 s("File (PDF / Word / Excel)", "Read the scheme circular: file, photo / screenshot, or pick from Scheme policies.", "读取方案通知：文件、照片/截图，或从 Scheme policies 选取。"),
 s("Or start from a template", "Or start from a template: achievement slabs, unit bands, price bands, V-Shield and more.", "或从模板开始：达成阶梯、台数区间、价格段、V-Shield 等。", do=[("scrolltext", "Or start from a template")]),
 s("Results", "Rules: check slabs and rates; Retailers: import numbers; Results: payout per retailer.", "规则：核对阶梯和费率；零售商：导入数据；结果：每个零售商的奖励。", do=[("top",)]),
])
ch("spol", "📜", "Scheme policies", "方案政策 (Scheme policies)", "Every scheme letter in one place with an AI summary", "所有方案函集中一处，附 AI 摘要", [
 s("📊 Dashboard", "Dashboard: running, upcoming and expired schemes at a glance.", "仪表板：进行中、即将开始和已过期方案一目了然。", do=[("goto", "schemepolicy")]),
 s("📜 All letters", "All letters: search and filter by month, model, status, category and audience.", "所有方案函：按月份、机型、状态、类别和受众搜索筛选。", do=[("clicktext", "📜 All letters"), ("wait", 1200)], tap=True),
 s("Y series display & growth scheme", "Tap a letter for its AI summary, slabs and the original file.", "点击方案函查看 AI 摘要、阶梯和原文件。", tap=True),
 s("css:#view .card", "Letter page: summary, eligible models, dates and download.", "方案函页面：摘要、适用机型、日期和下载。", do=[("clicktext", "Y series display & growth scheme"), ("wait", 2500), ("top",)]),
 s("📤 Publish", "Publish (HO / publishers): upload a new letter, AI reads it, choose who sees it.", "发布（总部/发布者）：上传新方案函，AI 读取，选择可见对象。", do=[("goto", "schemepolicy"), ("clicktext", "📤 Publish"), ("wait", 1200)], tap=True),
])
