/* 🛡️ DPDP kit — checks, plan and papers. Needs dpdpdata.js.
   D.areas / D.chk: questions of the gap check · D.phase / D.task: plan up to 13 May 2027 · D.docs: papers with fields {…} in English, the customer texts also in Hindi */
(function (W) {
  "use strict";
  var D = W.DPDP, rows = D.rows;
  // areas of the check: id, icon, name, highest penalty in crore behind it, source
  D.areas = rows(`gov|🧭|Responsibility|50|s. 8(1), 8(4), 8(9), Rule 9
map|🗂️|List of all data|50|s. 4, 8(3), 8(7)
note|📄|Notices|50|s. 5, Rule 3
cons|✅|Consent and withdrawal|50|s. 6
righ|🙋|Requests and grievances|50|s. 11 to 14, Rule 14
safe|🔒|Security|250|s. 8(5), Rule 6
brea|🚨|Breaches|200|s. 8(6), Rule 7
keep|🗑️|Keep and delete|50|s. 8(7), Rule 8
vend|🤝|Service providers|250|s. 8(1), 8(2), Rule 6
chil|🧒|Children|200|s. 9, Rules 10 to 12
abro|🌏|Outside India|50|s. 16, Rule 15
peop|🎓|People and training|50|s. 8(4)`, 5);
  // questions: id | area | weight 1–3 | who (all, ho, st) | question | what a good answer looks like | what to do if not | paper
  D.chk = rows(`g1|gov|3|all|Is one person named who is responsible for data protection?|Name, email and phone are known in the company|Name a privacy contact in writing|letter
g2|gov|3|all|Is the contact published for everybody?|On the website, in the app, on notices and in the stores|Publish name or function, email and phone|contact
g3|gov|2|all|Does the management look at data protection every month?|A fixed point in the monthly review, with open gaps|Add it to the monthly review|brief
g4|gov|3|all|Is it written down who decides what between HO and the state company?|A signed agreement or minutes|Sign the agreement between HO and the state company|hostate
g5|gov|2|all|Is there a policy that everybody knows?|One policy, signed by the management|Adopt the policy|policy
g6|gov|2|all|Is a new project checked before it starts?|A short impact check for new forms, apps and campaigns|Use the impact check for every new project|dpia
m1|map|3|all|Is there a list of all processes with personal data?|The register in this tool is filled and checked by the owners|Fill the register, start with the library|
m2|map|2|all|Is the purpose and the legal reason clear for each process?|Every line has a purpose and a reason|Go through the lines with the owners|
m3|map|2|all|Is only the needed data collected?|Forms have no field without a reason|Take out fields that nobody needs|
m4|map|3|all|Are old files on laptops, phones and shared drives found?|The scan was done in every department|Run the file scan and delete what is not needed|
m5|map|1|all|Is the list checked at least twice a year?|Date of the next check is set|Set a date and an owner|
n1|note|3|all|Is there a notice at every place where data is collected?|Bill counter, forms, apps, job applications, service desk|Write and place the missing notices|n_cust
n2|note|3|all|Does each notice name data, purpose, withdrawal, rights and the way to the Board?|All points of Rule 3 are there|Compare every notice with the checklist|n_cust
n3|note|2|all|Can people choose English or their own language?|English, Hindi and the language of the state|Translate the notices|n_cust
n4|note|2|all|Is there a plan to inform people who gave data earlier?|Message for old customers, retailers and staff is ready|Prepare the message for old data|n_old
n5|note|2|all|Is there a notice for employees and promoters?|Handed over and signed|Hand over the notice for staff|n_emp
c1|cons|3|all|Is every offer by SMS, WhatsApp, mail or call based on a separate consent?|Consent with date, text and channel is saved|Stop messages without consent, ask again|n_mkt
c2|cons|3|all|Do people tick the box themselves?|No box is ticked before, no yes in the small print|Change the forms|n_mkt
c3|cons|3|all|Is it as easy to take back a consent as to give it?|STOP by SMS, one tap in the app, or one mail|Set up the way to withdraw|withdraw
c4|cons|2|all|Can you prove a consent within one day?|A list or system with who, when, which text|Save the proof with every consent|
c5|cons|2|all|Do your providers also stop after a withdrawal?|Lists at the provider are updated within days|Agree the process with the provider|dpa
r1|righ|3|all|Is it published how a person can send a request?|Email, form or phone, and what is needed to identify|Publish the way for requests|contact
r2|righ|2|all|Is the time for an answer published and below 90 days?|For example 30 days|Fix and publish the time|contact
r3|righ|2|all|Is every request written down with its date?|The request desk in this tool is used|Use the request desk|sop_req
r4|righ|2|all|Can you find all data of one person within a week?|Tested with one example|Do one test request|sop_req
r5|righ|1|all|Is there a way to name a nominee?|A line in the form is enough|Add it to the request form|reqform
s1|safe|3|all|Does everybody have an own login?|No shared accounts, two steps for important systems|Close shared logins|policy
s2|safe|3|all|Do people see only the data they need?|Rights are checked every quarter|Check the rights and take back what is too much|
s3|safe|3|all|Are laptops and phones locked and encrypted?|Screen lock, encryption, remote wipe|Switch it on for all devices|
s4|safe|3|all|Is personal data kept out of chat groups and private mail?|Lists go through vWork or a link with a login|Announce the rule and check groups|undertake
s5|safe|2|all|Are IDs, bank data and numbers masked where nobody needs them?|Only the last digits are visible|Mask the fields in reports and exports|
s6|safe|2|all|Are logs kept for one year and looked at?|Somebody gets alerts and checks them|Set the period and name a person|
s7|safe|2|all|Is there a backup that was tested?|Restore was tried this year|Test the restore|
s8|safe|2|all|Do rights end on the last working day?|Checklist for leavers|Add it to the exit checklist|
b1|brea|3|all|Does everybody know what a breach is and whom to call?|Phone number is on the wall|Print the one-pager and tell the teams|sop_brea
b2|brea|3|all|Is the report to the Board and the persons prepared?|Texts are ready, one person decides|Fill in the papers for a breach|br_board
b3|brea|2|all|Can you report a cyber incident to CERT-In within 6 hours?|Contact and form are known in IT|Agree the way with IT|sop_brea
b4|brea|2|all|Was a breach practised once?|One exercise with a date|Do a one-hour exercise|sop_brea
b5|brea|2|all|Must providers report a breach to you at once?|The time stands in the contract|Add it to the contracts|dpa
k1|keep|3|all|Does every process have a period and a reason for it?|The table is signed by finance and legal|Fix the periods|retention
k2|keep|3|all|Is data really deleted after the period?|A date and a name for each deletion|Plan the deletion days|retention
k3|keep|2|all|Are copies of IDs deleted when the check is over?|No ID copies in drawers and mails|Remove old copies|retention
k4|keep|1|all|Is data deleted at the providers too?|Written confirmation|Ask for the confirmation|dpa
v1|vend|3|all|Is there a list of all service providers with personal data?|The partner list in this tool is filled|Fill the partner list|
v2|vend|3|all|Does every processor have a contract with data clauses?|Signed contract with security, breach, deletion|Send the contract annex|dpa
v3|vend|2|all|Is it clear which partners decide on their own?|Role is written for each partner|Set the role in the partner list|
v4|vend|2|all|Are important providers checked once a year?|Short questionnaire with answers|Send the questionnaire|vendchk
h1|chil|3|all|Do you ask for the age where young people are likely?|Student offer, contests, school events|Add the question to the forms|n_stud
h2|chil|3|all|Is there a way to get the consent of a parent?|One-time code to the parent, or the parent is present|Set up the consent of a parent|n_stud
h3|chil|3|all|Is there no targeted advertising to people below 18?|Lists are checked for age|Take them off the lists|
a1|abro|2|ho|Is there a list of systems that are run or opened outside India?|System, country, data, reason|Fill the list with IT|
a2|abro|2|ho|Do you know how to stop a transfer if a country is named?|A plan with a time|Write down the steps|
a3|abro|1|ho|Do you watch new orders of the government?|One person reads the Gazette and MeitY news|Name a person|
p1|peop|3|all|Are all employees trained?|Quiz passed, list in this tool|Start the training for all roles|
p2|peop|2|all|Are promoters and store staff trained?|A short lesson and the one-pager at the counter|Train them in the morning meeting|
p3|peop|2|all|Has everybody signed the duty of confidentiality?|Signed paper in the file|Collect the signatures|undertake
p4|peop|1|all|Is it part of the first day for new people?|Item on the joining checklist|Add it to the checklist|`, 8).map(function (r) { return { id: r[0], a: r[1], w: +r[2], who: r[3], q: r[4], good: r[5], fix: r[6], doc: r[7] }; });

  // ---------------------------------------------------------------- plan
  D.phase = [["p1", "Set up", "2026-12-28", "2027-01-15", "Who is responsible, who decides, what is the plan"], ["p2", "Find", "2027-01-11", "2027-02-10", "All data, all processes, all partners"], ["p3", "Check", "2027-02-01", "2027-02-20", "Gap check and risks"], ["p4", "Fix", "2027-02-15", "2027-04-10", "Notices, consent, security, contracts, deletion"], ["p5", "Train and test", "2027-04-01", "2027-05-05", "People, requests, breach exercise"], ["p6", "Go", "2027-05-01", "2027-05-13", "Everything is in place before the date"], ["p7", "Keep it running", "2027-05-13", "2027-12-31", "Reviews, new projects, yearly check"]];
  // id | phase | who (ho, st, all) | owner | due | title | how | paper or tab
  D.task = rows(`t01|p1|ho|Management|2027-01-05|Name the privacy lead of vivo HO|One person with time and access to the management. Letter is ready.|doc:letter
t02|p1|st|Management|2027-01-10|Name the privacy contact of the state company|One person in each of the 24 companies. HR or admin fits well.|doc:letter
t03|p1|ho|Privacy lead|2027-01-08|Kick-off with all 24 state companies|One hour: the Act, this tool, the dates. Use the one-pagers.|one:dpdp
t04|p1|all|Privacy contact|2027-01-12|Fill in the company profile|Legal name, address, contact. All papers use these data.|tab:prof
t05|p1|ho|Legal|2027-01-15|Decide the roles of HO and the state companies|Who decides about customers, retailers, staff, promoters, stores.|doc:hostate
t06|p1|ho|Legal|2027-01-15|Let a law firm confirm the main points|Roles, periods, notices, student offer. Give them the export of this tool.|tab:rep
t07|p1|ho|Management|2027-01-15|Set the budget|Law firm, IT security, translation, training time.|
t08|p2|all|Heads of departments|2027-01-25|List all processes with personal data|Start with the library, one department after the other. 30 minutes each.|tab:find
t09|p2|all|All teams|2027-01-31|Scan the files on laptops and drives|The scan runs on the device, nothing is uploaded.|tab:scan
t10|p2|all|Heads of departments|2027-02-05|Collect all forms|Paper, Excel, Google Forms, WhatsApp. Check each with the form check.|tab:form
t11|p2|all|Purchase|2027-02-05|List all service providers with data|Agencies, senders, hosting, couriers, security company.|tab:ven
t12|p2|ho|IT|2027-02-10|List all systems and their place|Also those that run or are opened outside India.|tab:reg
t13|p2|ho|IT|2027-02-10|List all APIs with partners|Data fields, contract, contact for breaches.|tab:ven
t14|p3|all|Privacy contact|2027-02-15|Answer the gap check|Honest answers. “Partly” is allowed. Add the proof.|tab:chk
t15|p3|ho|Privacy lead|2027-02-18|Do an impact check for the risky projects|Student offer, device lock, attendance by GPS or face, AI tools.|doc:dpia
t16|p3|ho|Privacy lead|2027-02-20|Report the result to the management|HO and all states on one page.|tab:rep
t17|p4|all|IT|2027-02-28|Close shared logins|Everybody gets an own login. Two steps for vWork, mail and payouts.|
t18|p4|all|IT|2027-03-10|Lock and encrypt all devices|Laptops, tablets, store phones. Remote wipe.|
t19|p4|all|All teams|2027-03-05|Take personal data out of chat groups|Delete old lists. Share a link with a login from now on.|
t20|p4|ho|IT|2027-03-15|Mask numbers in reports and exports|Mobile, PAN, bank. Full data only for those who need it.|
t21|p4|ho|IT|2027-03-20|Keep logs for one year and look at them|Alerts for large exports and logins at night.|
t22|p4|all|Finance and legal|2027-03-05|Fix the periods for keeping data|Tax, company and labour law first, then purpose.|doc:retention
t23|p4|all|All teams|2027-03-25|First deletion day|Old applications, ID copies, contest lists, exports.|
t24|p4|all|Retail|2027-03-15|Notice at the bill counter|English, Hindi and the language of the state.|doc:n_cust
t25|p4|ho|Product|2027-03-20|Notices in the retailer app and on the website|With the way to withdraw and the contact.|doc:privacy
t26|p4|all|HR|2027-03-10|Notice for employees, promoters and candidates|Hand over, sign, file.|doc:n_emp
t27|p4|all|Marketing|2027-03-20|Clean the lists for offers|Only people with a saved consent stay on the list.|doc:n_mkt
t28|p4|all|Marketing|2027-03-25|Set up the way to withdraw|STOP by SMS, one tap, one mail. Also at the sender.|doc:withdraw
t29|p4|ho|Retail|2027-03-31|Student offer: age and parent|Ask the age first. Below 18: code to the parent.|doc:n_stud
t30|p4|all|Purchase|2027-04-05|Contract annex for all processors|Send, follow up, file. Important ones first.|doc:dpa
t31|p4|ho|Legal|2027-04-05|Sign the agreement with all state companies|One text for all 24.|doc:hostate
t32|p4|all|Security|2027-03-15|Signs for CCTV, period of 30 days|At each door, with the contact.|doc:cctv
t33|p4|all|Service|2027-03-31|New job sheet for repairs|No screen code on paper, consent for tests, wiping.|doc:n_serv
t34|p4|ho|IT|2027-04-10|Plan for data outside India|What to do within days if a country is named.|
t35|p5|all|HR|2027-04-20|Train all employees|15 minutes and the quiz, by role.|tab:learn
t36|p5|all|Retail|2027-04-25|Train promoters and store staff|Morning meeting with the one-pager.|one:dpdp
t37|p5|all|Privacy contact|2027-04-20|Try one request|A colleague asks for the own data. How long does it take?|tab:req
t38|p5|all|Privacy contact|2027-04-25|Practise a breach|One hour: a lost phone with a customer list.|tab:inc
t39|p5|all|Privacy contact|2027-04-30|Publish contact and way for requests|Website, app, stores, notices.|doc:contact
t40|p5|ho|Privacy lead|2027-05-05|Answer the gap check again|Close what is still red.|tab:chk
t41|p6|all|Marketing|2027-05-07|Inform people with old data|Customers, retailers, staff. As soon as reasonably practicable.|doc:n_old
t42|p6|ho|Management|2027-05-10|Release by the management|All red points are closed or have a date.|tab:rep
t43|p6|all|Privacy contact|2027-05-12|Print the emergency card|Whom to call when data is lost. For every office and store.|doc:card
t44|p7|all|Privacy contact|2027-06-15|Monthly review|Requests, breaches, new processes.|tab:rep
t45|p7|all|Heads of departments|2027-09-30|Check the register again|New and ended processes.|tab:reg
t46|p7|ho|Privacy lead|2027-11-13|Yearly check of important providers|Questionnaire and proof.|doc:vendchk
t47|p7|ho|Privacy lead|2027-12-15|Impact check and audit like a significant company|Voluntary, but it prepares you if vivo is named.|doc:dpia`, 8).map(function (r) { return { id: r[0], ph: r[1], who: r[2], own: r[3], due: r[4], t: r[5], how: r[6], go: r[7] }; });

  // ---------------------------------------------------------------- papers. # heading · ## smaller · - bullet · 1. number · | table | · {field} from the profile · [____] to fill in
  var EN_R = "**Your rights.** You can ask which data we have about you, ask us to correct, complete, update or delete it, and name another person who can use these rights for you. You can take back a consent at any time, as easily as you gave it.\nWrite to **{mail}** or call **{phone}**. We answer within {days} days.\nIf our answer does not help, you can complain to the Data Protection Board of India (dpbi.gov.in).",
    HI_R = "**आपके अधिकार.** आप पूछ सकते हैं कि हमारे पास आपका कौन-सा डेटा है, उसे सही, पूरा, अपडेट या डिलीट करने के लिए कह सकते हैं, और इन अधिकारों के लिए किसी व्यक्ति को नामित कर सकते हैं। आप अपनी सहमति कभी भी उतनी ही आसानी से वापस ले सकते हैं जितनी आसानी से दी थी।\n**{mail}** पर लिखें या **{phone}** पर कॉल करें। हम {days} दिनों में जवाब देंगे।\nअगर हमारे जवाब से समाधान न हो, तो आप भारतीय डेटा संरक्षण बोर्ड (dpbi.gov.in) में शिकायत कर सकते हैं।";
  var T = {}; D.docs = []; var doc = function (id, g, ic, n, sub, en, hi, o) { D.docs.push(Object.assign({ id: id, g: g, ic: ic, n: n, s: sub, en: en, hi: hi || "" }, o)); T[id] = D.docs[D.docs.length - 1]; };
  D.dgrp = [["note", "Notices and consent"], ["comp", "Inside the company"], ["part", "Partners"], ["case", "Requests and breaches"]];
  doc("n_cust", "note", "🧾", "Notice for customers: bill and warranty", "For the counter, the bill or a QR code", `# Your data at {store}
**{legal}** ({addr}) uses your data for your purchase.
| Data | Why we need it | How long |
| Name, mobile number, address | Bill, and to reach you about your purchase | As long as tax law needs the bill |
| IMEI of the phone, date of purchase | Warranty and service | Warranty period plus 1 year |
| GST number, if you want a GST bill | Tax | As long as tax law needs it |
Your data goes to vivo's systems for billing and warranty and to authorities if a law says so. It does not go to anybody for advertising.
We send you offers **only** if you agree to it separately.
${EN_R}
Date: {date}`, `# {store} पर आपका डेटा
**{legal}** ({addr}) आपकी खरीद के लिए आपका डेटा इस्तेमाल करता है।
| डेटा | क्यों ज़रूरी है | कितने समय तक |
| नाम, मोबाइल नंबर, पता | बिल, और आपकी खरीद के बारे में संपर्क | जब तक टैक्स कानून के लिए बिल ज़रूरी है |
| फ़ोन का IMEI, खरीद की तारीख | वारंटी और सर्विस | वारंटी की अवधि और 1 साल |
| GST नंबर, अगर आपको GST बिल चाहिए | टैक्स | जब तक टैक्स कानून के लिए ज़रूरी है |
आपका डेटा बिल और वारंटी के लिए vivo के सिस्टम में जाता है, और कानून के अनुसार सरकारी विभागों को दिया जा सकता है। विज्ञापन के लिए किसी को नहीं दिया जाता।
ऑफ़र के मैसेज हम **तभी** भेजते हैं जब आप अलग से सहमति देते हैं।
${HI_R}
तारीख: {date}`);
  doc("n_mkt", "note", "📣", "Consent for offers", "A box for each channel, nothing ticked before", `# May we send you offers?
**{legal}** would like to tell you about new phones, offers and events of vivo. This is your free choice. Your purchase, your price and your warranty do not depend on it.
We use: your name, your mobile number or email address, and the model you bought.
Please tick what you want:
☐ SMS     ☐ WhatsApp     ☐ Email     ☐ Phone call
☐ I am 18 years old or older.
Name: [____]     Mobile / email: [____]
Date: [____]     Signature: [____]
**You can stop at any time:** send STOP to the same number, tap “Stop offers” in the message, or write to {mail}. We and our senders then stop within [7] days.
The sender [name of SMS or WhatsApp provider] works for us and may not use your data for anything else. We keep your consent as proof until one year after you stop.
${EN_R}`, `# क्या हम आपको ऑफ़र भेज सकते हैं?
**{legal}** आपको vivo के नए फ़ोन, ऑफ़र और इवेंट के बारे में बताना चाहता है। यह पूरी तरह आपकी इच्छा है। आपकी खरीद, कीमत और वारंटी इस पर निर्भर नहीं है।
हम इस्तेमाल करते हैं: आपका नाम, मोबाइल नंबर या ईमेल, और आपने जो मॉडल खरीदा।
कृपया जो चाहिए उस पर निशान लगाएँ:
☐ SMS     ☐ WhatsApp     ☐ ईमेल     ☐ फ़ोन कॉल
☐ मेरी उम्र 18 साल या उससे ज़्यादा है।
नाम: [____]     मोबाइल / ईमेल: [____]
तारीख: [____]     हस्ताक्षर: [____]
**आप कभी भी रोक सकते हैं:** उसी नंबर पर STOP भेजें, मैसेज में “Stop offers” दबाएँ, या {mail} पर लिखें। हम और हमारे मैसेज भेजने वाले [7] दिनों में बंद कर देंगे।
मैसेज भेजने वाली कंपनी [SMS या WhatsApp कंपनी का नाम] हमारे लिए काम करती है और आपका डेटा किसी और काम में नहीं ले सकती। आपकी सहमति का रिकॉर्ड हम बंद होने के एक साल बाद तक रखते हैं।
${HI_R}`);
  doc("n_stud", "note", "🎓", "Student offer: notice and consent of a parent", "With the part for students below 18", `# Student offer: your data
**{legal}** checks that you are a student before you get the student price.
| Data | Why we need it | How long |
| Age | To know if a parent has to agree | With the result |
| Rocket ID, or a student document | To confirm that you are a student | Only until the check is done |
| Result of the check, IMEI, bill number | To show that the offer was used correctly | [1] year |
The check is done by [Rocket ID / name of the provider] for us. The provider only tells us yes or no.
**If you don't want this,** you can buy the phone at the normal price.
☐ I am 18 or older and I agree to the check of my student status.
Name: [____]     Date: [____]     Signature: [____]
## If you are below 18
Your mother, father or legal guardian has to agree **before** we use your data.
☐ I am the parent or legal guardian of [name of the student]. I am 18 or older. I agree to the check for the student offer.
Name: [____]     Mobile number for the one-time code: [____]
Code confirmed: ☐ yes     Checked by (store staff): [____]
We don't track students, and we don't send them advertising.
${EN_R}`, `# छात्र ऑफ़र: आपका डेटा
छात्र कीमत देने से पहले **{legal}** जाँचता है कि आप छात्र हैं।
| डेटा | क्यों ज़रूरी है | कितने समय तक |
| उम्र | यह जानने के लिए कि माता-पिता की सहमति चाहिए या नहीं | जाँच के नतीजे के साथ |
| Rocket ID या छात्र होने का दस्तावेज़ | यह पक्का करने के लिए कि आप छात्र हैं | सिर्फ़ जाँच पूरी होने तक |
| जाँच का नतीजा, IMEI, बिल नंबर | यह दिखाने के लिए कि ऑफ़र सही इस्तेमाल हुआ | [1] साल |
यह जाँच [Rocket ID / कंपनी का नाम] हमारे लिए करती है। वह हमें सिर्फ़ हाँ या नहीं बताती है।
**अगर आप यह नहीं चाहते,** तो आप फ़ोन सामान्य कीमत पर खरीद सकते हैं।
☐ मेरी उम्र 18 साल या उससे ज़्यादा है और मैं छात्र होने की जाँच के लिए सहमत हूँ।
नाम: [____]     तारीख: [____]     हस्ताक्षर: [____]
## अगर आपकी उम्र 18 साल से कम है
हम आपका डेटा इस्तेमाल करें, उससे **पहले** आपकी माता, पिता या कानूनी अभिभावक की सहमति ज़रूरी है।
☐ मैं [छात्र का नाम] का/की माता-पिता या कानूनी अभिभावक हूँ। मेरी उम्र 18 साल या उससे ज़्यादा है। मैं छात्र ऑफ़र की जाँच के लिए सहमत हूँ।
नाम: [____]     वन-टाइम कोड के लिए मोबाइल नंबर: [____]
कोड सही: ☐ हाँ     जाँचने वाले स्टाफ़ का नाम: [____]
हम छात्रों को ट्रैक नहीं करते और उन्हें विज्ञापन नहीं भेजते।
${HI_R}`);
  doc("n_corp", "note", "💼", "Corporate offer: notice", "Work email and one-time code", `# Corporate offer: your data
**{legal}** checks that you work for a partner company before you get the corporate price.
| Data | Why we need it | How long |
| Work email address | To send the one-time code and check the company | [1] year |
| IMEI of the phone | To use the offer once | [1] year |
You pay on the page of [name of the payment partner]. Your name, address and payment data stay there. We don't store them.
**If you don't want this,** you can buy the phone at the normal price.
${EN_R}`, `# कॉर्पोरेट ऑफ़र: आपका डेटा
कॉर्पोरेट कीमत देने से पहले **{legal}** जाँचता है कि आप पार्टनर कंपनी में काम करते हैं।
| डेटा | क्यों ज़रूरी है | कितने समय तक |
| ऑफ़िस का ईमेल पता | वन-टाइम कोड भेजने और कंपनी जाँचने के लिए | [1] साल |
| फ़ोन का IMEI | ऑफ़र एक बार इस्तेमाल हो, इसके लिए | [1] साल |
भुगतान आप [पेमेंट पार्टनर का नाम] के पेज पर करते हैं। आपका नाम, पता और भुगतान का डेटा वहीं रहता है। हम उसे नहीं रखते।
**अगर आप यह नहीं चाहते,** तो आप फ़ोन सामान्य कीमत पर खरीद सकते हैं।
${HI_R}`);
  doc("n_ret", "note", "🏪", "Notice for retailers", "Onboarding, app, schemes and payouts", `# Your data as a vivo retailer
**{legal}** ({addr}) uses your data for the business with you.
| Data | Why we need it | How long |
| Name, shop, address, mobile number | Contract, supply, visits, messages about orders and schemes | Contract plus 8 years for the accounts |
| PAN, GST number, bank account | Payouts and tax | 8 years for the accounts |
| Login, device and use of the retailer app | Run the app, security | Account period plus 1 year |
| Photos of the shop and the display | Branding and visits | [2] years |
Your data goes to vivo HO and vivo's systems, to our bank for payouts, and to authorities if a law says so.
We need the data in the first three lines for the business with you. Offers for you as a private person need your separate consent.
${EN_R}`, `# vivo रिटेलर के रूप में आपका डेटा
**{legal}** ({addr}) आपके साथ कारोबार के लिए आपका डेटा इस्तेमाल करता है।
| डेटा | क्यों ज़रूरी है | कितने समय तक |
| नाम, दुकान, पता, मोबाइल नंबर | कॉन्ट्रैक्ट, सप्लाई, विज़िट, ऑर्डर और स्कीम के मैसेज | कॉन्ट्रैक्ट और हिसाब-किताब के लिए 8 साल |
| PAN, GST नंबर, बैंक खाता | पेआउट और टैक्स | हिसाब-किताब के लिए 8 साल |
| रिटेलर ऐप का लॉगिन, डिवाइस और इस्तेमाल | ऐप चलाने और सुरक्षा के लिए | अकाउंट की अवधि और 1 साल |
| दुकान और डिस्प्ले की फ़ोटो | ब्रांडिंग और विज़िट | [2] साल |
आपका डेटा vivo HO और vivo के सिस्टम में, पेआउट के लिए हमारे बैंक में, और कानून के अनुसार सरकारी विभागों को जाता है।
पहली तीन लाइनों का डेटा कारोबार के लिए ज़रूरी है। निजी तौर पर ऑफ़र भेजने के लिए आपकी अलग सहमति चाहिए।
${HI_R}`);
  doc("n_emp", "note", "🧑‍💼", "Notice for employees and promoters", "To hand over and sign", `# Your data at work
**{legal}** ({addr}) uses your data for your employment. For promoters who are employed by an agency, the agency [name] uses the data as the employer, and we use it for the work in the stores.
| Data | Why we need it | How long |
| Name, address, date of birth, contact, photo for the ID card | Employment, access | Employment plus 8 years for the accounts |
| Aadhaar, PAN, UAN, bank account | Salary, tax, social security as the law says | As the law says |
| Family and nominee | Insurance and benefits | Employment plus time for claims |
| Attendance, place and photo at punch-in | Working time and store visits, only during working hours | [1] year |
| Sales, targets, training results | Incentive and development | [2] years, payouts 8 years |
| Logins and use of company systems | Security | 1 year |
Your data goes to payroll, bank, insurance and authorities. Photos or videos for social media need your separate consent.
**Your part:** keep customer and retailer data safe, and report a loss at once to {person}, {phone}.
${EN_R}
Received on: [____]     Name: [____]     Signature: [____]`, `# काम पर आपका डेटा
**{legal}** ({addr}) आपकी नौकरी के लिए आपका डेटा इस्तेमाल करता है। जो प्रमोटर किसी एजेंसी के कर्मचारी हैं, उनका डेटा एजेंसी [नाम] नियोक्ता के रूप में इस्तेमाल करती है, और हम स्टोर के काम के लिए।
| डेटा | क्यों ज़रूरी है | कितने समय तक |
| नाम, पता, जन्म तिथि, संपर्क, ID कार्ड की फ़ोटो | नौकरी, प्रवेश | नौकरी और हिसाब-किताब के लिए 8 साल |
| आधार, PAN, UAN, बैंक खाता | वेतन, टैक्स, सामाजिक सुरक्षा, जैसा कानून कहता है | जैसा कानून कहता है |
| परिवार और नॉमिनी | बीमा और लाभ | नौकरी और क्लेम का समय |
| हाज़िरी, पंच-इन की जगह और फ़ोटो | काम का समय और स्टोर विज़िट, सिर्फ़ काम के घंटों में | [1] साल |
| सेल, टारगेट, ट्रेनिंग के नतीजे | इंसेंटिव और विकास | [2] साल, पेआउट 8 साल |
| कंपनी के सिस्टम का लॉगिन और इस्तेमाल | सुरक्षा | 1 साल |
आपका डेटा वेतन विभाग, बैंक, बीमा और सरकारी विभागों को जाता है। सोशल मीडिया के लिए फ़ोटो या वीडियो पर आपकी अलग सहमति चाहिए।
**आपकी ज़िम्मेदारी:** ग्राहक और रिटेलर का डेटा सुरक्षित रखें, और कुछ खो जाए तो तुरंत {person}, {phone} को बताएँ।
${HI_R}
मिला: [____]     नाम: [____]     हस्ताक्षर: [____]`);
  doc("n_cand", "note", "📝", "Notice for candidates", "For job posts, forms and referrals", `# Your application
**{legal}** uses your name, contact, CV and the notes of the interview to fill the position [____]. HR and the head of the department see them.
If we don't hire you, we delete your data [6] months after the decision. If you want us to keep it for other positions, please tell us:
☐ Keep my application for [12] months.
If a friend gave us your contact: we call you once. If you are not interested, we delete it the same week.
${EN_R}`, `# आपका आवेदन
**{legal}** पद [____] के लिए आपका नाम, संपर्क, CV और इंटरव्यू के नोट्स इस्तेमाल करता है। इन्हें HR और विभाग के प्रमुख देखते हैं।
अगर आपका चयन नहीं होता, तो फ़ैसले के [6] महीने बाद हम आपका डेटा डिलीट कर देते हैं। अगर आप चाहते हैं कि हम इसे दूसरे पदों के लिए रखें, तो बताएँ:
☐ मेरा आवेदन [12] महीने तक रखें।
अगर किसी दोस्त ने हमें आपका नंबर दिया है: हम एक बार कॉल करते हैं। अगर आपकी रुचि नहीं है, तो उसी हफ़्ते डिलीट कर देते हैं।
${HI_R}`);
  doc("n_serv", "note", "🔧", "Notice for the service centre", "Job sheet with consent for tests", `# Your phone and your data
**{legal}** uses your name, contact, IMEI and the description of the fault to repair your phone. We keep the job sheet for the warranty period plus 1 year.
**Please save your data before the repair.** We don't look at photos, chats or other private content.
Please choose:
☐ The phone was reset, or I took out my data.
☐ The test needs an unlocked phone. I agree that the technician opens it **only** for the test. The screen code is not written down.
☐ You may reset the phone if the repair needs it. My data is lost then.
Phones that nobody collects within [90] days after two reminders are wiped.
${EN_R}
Date: [____]     Signature: [____]`, `# आपका फ़ोन और आपका डेटा
**{legal}** आपका फ़ोन ठीक करने के लिए आपका नाम, संपर्क, IMEI और खराबी का विवरण इस्तेमाल करता है। जॉब शीट हम वारंटी की अवधि और 1 साल तक रखते हैं।
**कृपया रिपेयर से पहले अपना डेटा सेव कर लें।** हम फ़ोटो, चैट या दूसरी निजी चीज़ें नहीं देखते।
कृपया चुनें:
☐ फ़ोन रीसेट किया गया है, या मैंने अपना डेटा निकाल लिया है।
☐ जाँच के लिए फ़ोन खुला होना ज़रूरी है। मैं सहमत हूँ कि टेक्नीशियन इसे **सिर्फ़** जाँच के लिए खोले। स्क्रीन कोड कहीं लिखा नहीं जाता।
☐ रिपेयर के लिए ज़रूरी हो तो फ़ोन रीसेट कर सकते हैं। तब मेरा डेटा मिट जाएगा।
जो फ़ोन दो बार याद दिलाने के बाद भी [90] दिनों में नहीं लिए जाते, उनका डेटा मिटा दिया जाता है।
${HI_R}
तारीख: [____]     हस्ताक्षर: [____]`);
  doc("cctv", "note", "📹", "Sign for CCTV", "For doors of stores and offices", `# This area is under CCTV
**Why:** security of people and goods
**Who:** {legal}
**How long:** 30 days, longer only after an incident
**Your questions and rights:** {mail}, {phone}`, `# यहाँ CCTV कैमरे लगे हैं
**क्यों:** लोगों और सामान की सुरक्षा
**कौन:** {legal}
**कितने समय तक:** 30 दिन, किसी घटना के बाद ही ज़्यादा
**आपके सवाल और अधिकार:** {mail}, {phone}`);
  doc("n_old", "note", "📨", "Message to people with old data", "SMS, WhatsApp and mail (section 5(2))", `# Short message (SMS or WhatsApp)
{short}: You gave us your data for [your purchase / warranty / offers]. Here you can read which data we use and why, and you can stop or change it: [link]. Contact: {phone}
# Mail
**Subject: How we use your data**
Dear customer,
you have given us your consent to use [name, mobile number, model] for [purpose].
The Digital Personal Data Protection Act gives you clear rights. On [link] you can read which data we use, for what, and how long. There you can also take back your consent with one tap.
If you do nothing, we continue to use the data only for this purpose, until you take back your consent.
${EN_R}
Kind regards
{legal}`, `# छोटा मैसेज (SMS या WhatsApp)
{short}: आपने हमें [खरीद / वारंटी / ऑफ़र] के लिए अपना डेटा दिया था। हम कौन-सा डेटा क्यों इस्तेमाल करते हैं, यह यहाँ पढ़ें, और चाहें तो रोकें या बदलें: [link]. संपर्क: {phone}
# ईमेल
**विषय: हम आपका डेटा कैसे इस्तेमाल करते हैं**
प्रिय ग्राहक,
आपने हमें [नाम, मोबाइल नंबर, मॉडल] को [उद्देश्य] के लिए इस्तेमाल करने की सहमति दी है।
डिजिटल पर्सनल डेटा प्रोटेक्शन एक्ट आपको साफ़ अधिकार देता है। [link] पर आप पढ़ सकते हैं कि हम कौन-सा डेटा, किस काम के लिए और कितने समय तक इस्तेमाल करते हैं। वहीं एक टैप में आप सहमति वापस भी ले सकते हैं।
अगर आप कुछ नहीं करते, तो सहमति वापस लेने तक हम डेटा सिर्फ़ इसी उद्देश्य के लिए इस्तेमाल करते हैं।
${HI_R}
सादर
{legal}`);
  doc("contact", "note", "☎️", "Contact and way for requests", "For website, app and store (Rules 9 and 14)", `# Questions about your data?
**Contact:** {person}, {legal}
**Email:** {mail}     **Phone:** {phone}
**Address:** {addr}
**What you can ask for:** a summary of your data, correction, completion, update, deletion, taking back a consent, naming a nominee, a grievance.
**What we need from you:** your name and the mobile number or email address you gave us. We send a one-time code to it. We don't need a copy of your ID card.
**How long it takes:** we answer within {days} days.
**Not happy with the answer?** Then you can go to the Data Protection Board of India: dpbi.gov.in`, `# आपके डेटा के बारे में सवाल?
**संपर्क:** {person}, {legal}
**ईमेल:** {mail}     **फ़ोन:** {phone}
**पता:** {addr}
**आप क्या माँग सकते हैं:** अपने डेटा का सारांश, सुधार, पूरा करना, अपडेट, डिलीट, सहमति वापस लेना, नॉमिनी बनाना, शिकायत।
**हमें आपसे क्या चाहिए:** आपका नाम और वह मोबाइल नंबर या ईमेल जो आपने हमें दिया था। हम उस पर वन-टाइम कोड भेजते हैं। ID कार्ड की कॉपी नहीं चाहिए।
**कितना समय लगता है:** हम {days} दिनों में जवाब देते हैं।
**जवाब से संतुष्ट नहीं?** तब आप भारतीय डेटा संरक्षण बोर्ड जा सकते हैं: dpbi.gov.in`);
  doc("privacy", "note", "🌐", "Privacy policy for website or app", "Longer text, to adapt", `# Privacy policy
**{legal}**, {addr}. Date: {date}
## 1. What this text covers
This website and app: [address]. It says which personal data we use, why, for how long, and which rights you have.
## 2. Which data and why
| Data | Purpose | Reason | How long |
| Account: name, mobile number, email | Login, orders, messages about them | You gave it for this purpose | Account plus 1 year |
| Device, IP address, logs | Security, errors | Security duty | 1 year |
| Location, only if you switch it on | [Store finder] | Consent | Not stored |
| Cookies for statistics and advertising | [Measure visits] | Consent | [6] months |
## 3. Who gets the data
Our service providers for hosting, messages and support, with a contract and only for our purposes. vivo companies as far as they run a system. Authorities, if a law says so.
## 4. Outside India
[Some systems run in ____ or are supported from there.] We do this only as the law and the orders of the government allow.
## 5. Children
Our offers are for people of 18 years and older. Below 18 we need the consent of a parent. We don't track children and don't show them targeted advertising.
## 6. Security
Encryption, own logins, limited access, logs, backups, contracts with providers.
## 7. If something happens
We inform you and the Data Protection Board without delay.
## 8. Your rights
${EN_R}
## 9. Changes
We write the date of the last change at the top.`);
  doc("withdraw", "note", "↩️", "Form to take back a consent", "One page, no questions about reasons", `# I take back my consent
To {legal}, {mail}
Name: [____]     Mobile number or email that you know: [____]
I take back my consent for:
☐ offers and advertising (all channels)     ☐ only: ☐ SMS ☐ WhatsApp ☐ mail ☐ calls
☐ photos or videos of me     ☐ student offer or corporate offer     ☐ other: [____]
☐ Please also delete the data that no law needs any more.
Date: [____]     Signature (not needed for a mail): [____]
**For the office:** received on [____], stopped on [____], providers informed on [____], answer sent on [____] by [____]`, `# मैं अपनी सहमति वापस लेता/लेती हूँ
सेवा में {legal}, {mail}
नाम: [____]     मोबाइल नंबर या ईमेल जो आपके पास है: [____]
मैं इनके लिए सहमति वापस लेता/लेती हूँ:
☐ ऑफ़र और विज्ञापन (सभी)     ☐ सिर्फ़: ☐ SMS ☐ WhatsApp ☐ ईमेल ☐ कॉल
☐ मेरी फ़ोटो या वीडियो     ☐ छात्र या कॉर्पोरेट ऑफ़र     ☐ अन्य: [____]
☐ कृपया वह डेटा भी डिलीट करें जो अब किसी कानून के लिए ज़रूरी नहीं है।
तारीख: [____]     हस्ताक्षर (ईमेल में ज़रूरी नहीं): [____]
**ऑफ़िस के लिए:** मिला [____], बंद किया [____], कंपनियों को बताया [____], जवाब भेजा [____], किसने [____]`);
  // ---- inside the company
  doc("letter", "comp", "✉️", "Letter: privacy contact", "Names the responsible person", `# Responsible person for data protection
**{legal}**     Date: {date}
We name **{person}** as contact and responsible person for the protection of personal data, starting on [____].
**Tasks**
- Contact for customers, employees, retailers, HO and the Data Protection Board
- Keeps the register of processes, the gap check and the plan up to date
- Decides together with the management about reports of a breach
- Follows requests of persons and keeps to the published time
- Organises training
**Rights**
- May see all processes, systems and contracts with personal data
- Reports directly to the management, at least once a month
- Has [__] hours a week for this work and a deputy: [____]
Signed by the management: [____]     Accepted: [____]`);
  doc("policy", "comp", "📘", "Data protection policy", "Two pages for everybody in the company", `# Data protection policy of {legal}
Date: {date}     Contact: {person}, {mail}, {phone}
## 1. Our seven rules
1. We collect only data that we need for a clear purpose.
2. We tell people before we collect data, in words they understand.
3. We ask for consent where the law wants it, and accept a no.
4. We keep data correct, safe and only as long as needed.
5. We give data to others only with a contract or a law behind it.
6. We answer requests within {days} days.
7. We report a loss of data at once.
## 2. Working with data
- Own login for everybody. Passwords and codes are never shared.
- Screen lock on every device. Lost devices are reported at once.
- Customer, retailer and employee lists stay in vWork, vChat Workplace or the BI app. They don't go into private chats, private mail or free websites, also not into free AI tools.
- Exports are deleted when the work is done.
- Copies of ID cards only if a law or a check needs them, and only until the check is over.
- Papers with personal data go into a locked cupboard and then into the shredder.
## 3. New projects
Whoever plans a new form, app, campaign or partner fills in the impact check first and asks the privacy contact.
## 4. Children
Below 18 only with the consent of a parent. No tracking, no targeted advertising.
## 5. When something goes wrong
Call {phone}. Say what happened, when and which data. Don't delete anything and don't write about it in groups.
## 6. Who watches over it
The privacy contact checks samples every month and reports to the management. Breaking these rules can have consequences under labour law.
Signed by the management: [____]`);
  doc("retention", "comp", "🗓️", "Table: how long we keep data", "Filled from your register", `# How long we keep data
**{legal}**     Date: {date}     Checked by finance and legal: [____]
Data is deleted when the purpose is over and no law needs it. The Rules set a minimum of one year for personal data, traffic data and logs of the processing (Rule 8(3)). Other laws can ask for more, for example tax, company and labour law.
{REGTABLE}
**Deletion days:** first working day of [January, April, July, October]. The owner of each line deletes and signs in the register.
**Not deleted:** data that is needed for an open claim, an audit or an order of an authority. Reason and date are written down.`);
  doc("dpia", "comp", "🔍", "Impact check for a new project", "One hour before the start", `# Impact check
**Project:** [____]     **Owner:** [____]     **Company:** {legal}     **Date:** {date}
## 1. What is planned
[What happens with the data, from the first contact to the deletion]
## 2. Is it needed?
| Question | Answer |
| Which data, item by item? | [____] |
| What for? One sentence for each item. | [____] |
| Can it work with less data or without names? | [____] |
| Reason: consent or section 7? | [____] |
| How long is it kept, and why? | [____] |
| Can people below 18 be among them? | [____] |
| Who else gets the data? In which country? | [____] |
## 3. What can go wrong for the persons
| Risk | How likely (1–3) | How bad (1–3) | What we do about it |
| Data gets lost or stolen | | | [____] |
| Wrong decision because of wrong data | | | [____] |
| Data is used for something else | | | [____] |
| Somebody is watched all the time | | | [____] |
| People don't know about it | | | [____] |
## 4. Result
☐ Start     ☐ Start after these changes: [____]     ☐ Don't start
Privacy contact: [____]     Management: [____]     Next check: [____]`);
  doc("undertake", "comp", "🤐", "Duty of confidentiality", "One page to sign, for staff and promoters", `# I keep personal data confidential
I work for {legal}, or for a partner of the company, and I may see personal data of customers, retailers and colleagues.
- I use this data only for my work.
- I don't show it, send it or copy it to people who don't need it.
- I don't take pictures of bills, ID cards or screens with my own phone.
- I keep my login and codes to myself and lock my devices.
- I report a loss or a mistake at once to {person}, {phone}.
- This duty stays after my work has ended. On my last day I give everything back and delete it from my own devices.
I have understood that breaking this duty can have consequences under labour law and other laws.
Name: [____]     Employee number: [____]     Date: [____]     Signature: [____]`, `# मैं निजी डेटा गोपनीय रखूँगा/रखूँगी
मैं {legal} या कंपनी के किसी पार्टनर के लिए काम करता/करती हूँ और ग्राहकों, रिटेलरों और साथियों का निजी डेटा देख सकता/सकती हूँ।
- मैं यह डेटा सिर्फ़ अपने काम के लिए इस्तेमाल करूँगा/करूँगी।
- जिन लोगों को इसकी ज़रूरत नहीं है, उन्हें न दिखाऊँगा/दिखाऊँगी, न भेजूँगा/भेजूँगी, न कॉपी दूँगा/दूँगी।
- मैं अपने फ़ोन से बिल, ID कार्ड या स्क्रीन की फ़ोटो नहीं लूँगा/लूँगी।
- मैं अपना लॉगिन और कोड किसी को नहीं दूँगा/दूँगी और अपने डिवाइस लॉक रखूँगा/रखूँगी।
- कुछ खो जाए या गलती हो जाए तो तुरंत {person}, {phone} को बताऊँगा/बताऊँगी।
- यह ज़िम्मेदारी नौकरी खत्म होने के बाद भी रहती है। आखिरी दिन मैं सब कुछ लौटा दूँगा/दूँगी और अपने डिवाइस से डिलीट कर दूँगा/दूँगी।
मैं समझता/समझती हूँ कि इसे तोड़ने पर श्रम कानून और दूसरे कानूनों के तहत कार्रवाई हो सकती है।
नाम: [____]     कर्मचारी नंबर: [____]     तारीख: [____]     हस्ताक्षर: [____]`);
  doc("brief", "comp", "📋", "One page for the management", "Status and decisions", `# Data protection: status for the management
**{legal}**     {date}
**The date:** the main duties of the DPDP Act start on 13 May 2027. {LEFT} days are left. Penalties go up to ₹250 crore.
**Where we stand:** {SCORE}
**Open points with the highest risk**
{TOPGAPS}
**Tasks:** {TASKS}
**Decisions we need today**
1. [Name of the responsible person and hours per week]
2. [Budget for law firm, IT security and translation]
3. [Stop of a process that has no legal reason]`);
  doc("card", "comp", "🆘", "Emergency card", "For the wall of every office and store", `# Data lost? Call at once.
**{phone}** ({person})
{mail}
**Lost phone or laptop · mail to the wrong person · customer list in a group · stranger in the system · stolen file**
1. Call. Also at night, also if you are not sure.
2. Say what happened, when, and which data.
3. Change your password. Lock the device from a distance.
4. Don't delete anything. Don't write about it in groups.
Nobody gets into trouble for calling early.`, `# डेटा खो गया? तुरंत कॉल करें।
**{phone}** ({person})
{mail}
**फ़ोन या लैपटॉप खो गया · ईमेल गलत व्यक्ति को चला गया · ग्राहक की लिस्ट ग्रुप में चली गई · कोई अनजान सिस्टम में है · फ़ाइल चोरी हो गई**
1. कॉल करें। रात में भी, और तब भी जब आप पक्के न हों।
2. बताएँ कि क्या हुआ, कब हुआ और कौन-सा डेटा था।
3. अपना पासवर्ड बदलें। डिवाइस को दूर से लॉक करें।
4. कुछ भी डिलीट न करें। ग्रुप में इसके बारे में न लिखें।
जल्दी कॉल करने पर किसी को परेशानी नहीं होगी।`);
  // ---- partners
  doc("dpa", "part", "📑", "Contract annex for service providers", "For everybody who works with data for you", `# Annex: protection of personal data
between **{legal}** (company) and **[name of the service provider]** (processor)
## 1. Order
The processor works with personal data only for the company and only as instructed in writing.
| Purpose | Data | Persons | Period |
| [____] | [____] | [____] | [____] |
## 2. Security (Rule 6)
The processor has at least: encryption or masking, own logins and limited access, logs that are checked and kept for one year, tested backups, and people who are bound to confidentiality.
## 3. Breach
The processor informs the company **within [12] hours** after it knows of a breach, by phone {phone} and mail {mail}, with everything the company needs for its report to the Board and the persons. The company alone decides about these reports.
## 4. Other providers
Only with the written consent of the company and with the same duties. The list today: [____]
## 5. Requests of persons
The processor sends them to the company within 2 working days and helps with access, correction and deletion. After a withdrawal of consent it stops within [7] days.
## 6. Place
The data stays in [India]. Another country needs the written consent of the company.
## 7. End
At the end the processor gives the data back or deletes it, also from backups, and confirms it in writing, unless a law needs it longer.
## 8. Check
The company may ask for proof and check once a year, and after every breach.
## 9. No other use
No use for own purposes, no sale, no training of AI models with the data.
Company: [____]     Processor: [____]     Date: [____]`);
  doc("hostate", "part", "🏛️", "Agreement between HO and a state company", "Who decides, who answers, who reports", `# Who is responsible for which data
between **[vivo HO, legal name]** and **{legal}**
## 1. Who decides why and how
| Data | Who decides | Who works on it |
| Customers: warranty, national campaigns, customer care | HO | HO, state company as processor |
| Customers: bills of the state company's stores, local contests | State company | State company, HO as processor for the system |
| Retailers: contract and supply in the state | State company | State company, HO as processor for vWork |
| Retailers: app, national schemes | HO | HO |
| Employees and candidates of the state company | State company | State company |
| Promoters | [State company / agency / HO] | [____] |
| BI reports, API logs | HO | HO, state company sees its own state |
## 2. Notices
Whoever decides writes the notice. HO gives the texts in English and Hindi, the state company adds the language of the state.
## 3. Requests and grievances
A request goes on the same day to the company that decides. The answer goes out within {days} days.
## 4. Breach
Each company informs the other at once by phone. The company that decides reports to the Board and to the persons. Phone HO: [____]     Phone state company: {phone}
## 5. Security and deletion
Both follow the same policy, the same periods and use the same tool.
## 6. Review
Once a year and after every breach.
HO: [____]     State company: [____]     Date: [____]`);
  doc("vendchk", "part", "🔎", "Questions to a service provider", "Ten questions, once a year", `# Questions about data protection
From: {legal}, {person}, {mail}     To: [____]     Answer by: [____]
| Question | Answer |
| 1. Which of our data do you have, and since when? | [____] |
| 2. Where is it stored (city, country)? | [____] |
| 3. Who can see it? How many people? | [____] |
| 4. Is it encrypted, stored and on the way? | [____] |
| 5. Do you have own logins and logs for one year? | [____] |
| 6. Which other companies work for you with it? | [____] |
| 7. Did you have a breach in the last 12 months? | [____] |
| 8. Whom do we call at night? | [____] |
| 9. When do you delete our data? Please confirm the last deletion. | [____] |
| 10. Do you have a certificate or an audit report (for example ISO 27001)? | [____] |
Name, function, signature: [____]`);
  // ---- requests and breaches
  doc("reqform", "case", "🙋", "Form for requests", "Access, correction, deletion, grievance, nominee", `# Request about my data
To {legal}, {mail}
Name: [____]     Mobile number or email that you know: [____]
I would like:
☐ a summary of my data and with whom it was shared
☐ a correction or update: [what is wrong, what is right]
☐ deletion of my data
☐ to take back my consent for: [____]
☐ to name a nominee: [name, contact]
☐ to file a grievance: [what happened]
Date: [____]
We send a one-time code to your number or email to be sure it is you. We answer within {days} days.`, `# मेरे डेटा के बारे में अनुरोध
सेवा में {legal}, {mail}
नाम: [____]     मोबाइल नंबर या ईमेल जो आपके पास है: [____]
मुझे चाहिए:
☐ मेरे डेटा का सारांश और वह किसे दिया गया
☐ सुधार या अपडेट: [क्या गलत है, क्या सही है]
☐ मेरे डेटा को डिलीट करना
☐ इसके लिए सहमति वापस लेना: [____]
☐ नॉमिनी बनाना: [नाम, संपर्क]
☐ शिकायत करना: [क्या हुआ]
तारीख: [____]
यह पक्का करने के लिए कि आप ही हैं, हम आपके नंबर या ईमेल पर वन-टाइम कोड भेजते हैं। हम {days} दिनों में जवाब देते हैं।`);
  doc("sop_req", "case", "🧭", "Process: answer a request", "Six steps from the mail to the answer", `# How we answer a request
Contact: {person}, {mail}. Time: {days} days, never more than 90.
1. **Write it down** on the same day in the request desk: name, contact, what is asked, channel, date.
2. **Check who asks.** Code to the known number or email. No new ID copies. For a child: the parent.
3. **Find the data.** Ask the owners in the register. Also providers, mails and exports.
4. **Decide.** Access: always, as a summary. Correction: check and change. Deletion: yes, unless the purpose or a law still needs the data. Then say which one.
5. **Do it,** also at the providers.
6. **Answer** in plain words, with our contact and the way to the Board. Save the answer in the request desk.
**We may say no** if a law needs the data, if it is needed for a claim or an investigation, or if we can't be sure who asks. We always give the reason.`);
  doc("reply", "case", "💬", "Answers to requests", "Texts for the usual cases", `# Received
Dear {NAME}, thank you for your message of {RDATE}. We are working on it and answer by {RDUE}. To be sure that it is you, please send us the code that we have just sent to your number. Contact: {person}, {mail}, {phone}
# Summary of the data
Dear {NAME}, here is what we have about you.
| Data | What for | Since | Until |
| [____] | [____] | [____] | [____] |
We shared it with: [____]. You can ask us at any time to correct or delete it.
# Corrected
Dear {NAME}, we have corrected your data: [old → new]. We have also told [____].
# Deleted
Dear {NAME}, we have deleted your data on [____], also at our service providers. Not deleted: [bill of ____], because tax law needs it until [____]. Nobody uses it for anything else.
# Not possible
Dear {NAME}, we can't delete [____] now, because [law or open claim]. We do it on [____]. If you don't agree, please write to us again. You can also go to the Data Protection Board of India (dpbi.gov.in).
# Consent stopped
Dear {NAME}, you get no more offers from us from [____] on. It can take up to [7] days until messages that are already planned stop.`);
  doc("sop_brea", "case", "🚨", "Process: breach", "From the first call to the last report", `# What we do after a breach
| When | What | Who |
| At once | Take the call, write down the time. Stop the leak: lock, change passwords, call back the mail | Whoever notices, IT |
| Within 1 hour | Call {person}, {phone}. Management and IT join | Privacy contact |
| Within 6 hours | Cyber incident: report to CERT-In | IT |
| Without delay | First report to the Data Protection Board: what, how much, when, where, likely effect | Privacy contact |
| Without delay | Message to every affected person: what happened, what it means, what we do, what they can do, whom to call | Privacy contact, customer care |
| Within 72 hours | Detailed report to the Board: facts, cause, measures, who caused it if known, how it won't happen again, report on the messages to the persons | Privacy contact, legal |
| Within 2 weeks | Lessons: what do we change? | Management |
**Never:** wait until everything is clear · delete traces · write about it in groups · pay or negotiate alone.
**Proof:** every step with time and name in the breach desk.`);
  doc("br_pers", "case", "📩", "Breach: message to the persons", "Rule 7(1), filled from the breach desk", `# About your data
Dear {NAME},
**What happened:** {BWHAT}. This was on {BDATE}. These data of you were affected: {BDATA}.
**What it can mean for you:** {BRISK}
**What we do:** {BDO}
**What you can do:** {BTIP}
**Questions?** {person}, {mail}, {phone}
We are sorry about this.
{legal}`, `# आपके डेटा के बारे में
प्रिय {NAME},
**क्या हुआ:** {BWHAT}. यह {BDATE} को हुआ। आपका यह डेटा प्रभावित हुआ: {BDATA}.
**आपके लिए इसका क्या मतलब हो सकता है:** {BRISK}
**हम क्या कर रहे हैं:** {BDO}
**आप क्या कर सकते हैं:** {BTIP}
**सवाल?** {person}, {mail}, {phone}
हमें इसका खेद है।
{legal}`);
  doc("br_board", "case", "🏛️", "Breach: report to the Board", "First report and details within 72 hours (Rule 7(2))", `# First report (without delay)
To the Data Protection Board of India
From: {legal}, {addr}. Contact: {person}, {mail}, {phone}
- **What happened:** {BWHAT}
- **Kind and extent:** {BKIND}, about {BNUM} persons, data: {BDATA}
- **When:** {BDATE}. Known to us since: {BKNOWN}
- **Where:** {BWHERE}
- **Likely effect:** {BRISK}
# Details (within 72 hours after we knew: until {B72})
1. **Update of the description:** [____]
2. **Facts, events and circumstances that led to the breach:** {BCAUSE}
3. **Measures taken or planned to limit the risk:** {BDO}
4. **Findings about the person who caused it:** [____]
5. **Measures so that it does not happen again:** {BNEXT}
6. **Messages to the affected persons:** {BTOLD}
Date, name, function: [____]`);
  D.doc = T;
})(typeof window !== "undefined" ? window : globalThis);
