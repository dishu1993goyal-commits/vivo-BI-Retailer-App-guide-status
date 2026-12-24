// 🀄 Mandarin Bridge — the vivo dictionary (Chinese → English, with what each word does on screen).
// One line = zh|en|kind|what it does / means|risk        kind: btn menu field col status msg term chat unit dept
// risk: 0 safe · 1 changes or sends data · 2 deletes / can't be undone
// Used by the server (exact, instant, no AI) and, through tools/pages/build.py → mb-gloss.js, by the pages and the ✨ vWork panel.
const RAW = `
查询|Query|btn|Finds the records that match the filters you set|0
搜索|Search|btn|Finds records by the words you type|0
重置|Reset|btn|Clears the filters back to blank; no data is changed|0
刷新|Refresh|btn|Loads the page again with the latest data|0
新增|Add new|btn|Opens a blank form to create a new record|1
新建|Create new|btn|Opens a blank form to create a new record|1
添加|Add|btn|Adds one more item to the list|1
创建|Create|btn|Creates a new record|1
编辑|Edit|btn|Opens this record so you can change it; nothing changes until you save|0
修改|Change|btn|Opens it so you can change it; nothing changes until you save|0
查看|View|btn|Opens the record to read it; nothing is changed|0
详情|Details|btn|Shows everything about this record|0
查看详情|View details|btn|Shows everything about this record|0
删除|Delete|btn|Removes the record; it usually can't be brought back|2
批量删除|Bulk delete|btn|Deletes every ticked row at once|2
导入|Import|btn|Uploads many records from an Excel file|1
批量导入|Bulk import|btn|Uploads many records from an Excel file|1
导出|Export|btn|Downloads the list as an Excel file|0
批量导出|Bulk export|btn|Downloads the ticked rows or the whole list as Excel|0
导出记录|Export history|menu|Files you exported earlier, ready to download|0
下载|Download|btn|Saves the file on your device|0
下载模板|Download template|btn|Gets the blank Excel to fill before an import|0
模板下载|Template download|btn|Gets the blank Excel to fill before an import|0
上传|Upload|btn|Sends a file from your device to the system|1
提交|Submit|btn|Sends the form; it goes to the next step|1
提交审核|Submit for approval|btn|Sends the record to the approver|1
提交申请|Submit request|btn|Sends your request for approval|1
审核|Review (approve / reject)|btn|The checker approves or rejects the record|1
审批|Approve / approval|btn|The approver decides on the request|1
通过|Approve|btn|Accepts the record; it moves to the next step|1
驳回|Reject (send back)|btn|Sends the record back to the person who submitted it|1
拒绝|Reject|btn|Turns the request down|1
撤回|Withdraw|btn|Takes back something you submitted before it is approved|1
撤销|Cancel / undo|btn|Cancels an action that was already done|1
取消|Cancel|btn|Closes without saving|0
确定|OK|btn|Accepts and continues|1
确认|Confirm|btn|Accepts and continues|1
保存|Save|btn|Keeps the changes|1
暂存|Save as draft|btn|Keeps the form without submitting it|0
关闭|Close|btn|Closes this window|0
返回|Back|btn|Goes to the previous page|0
上一步|Previous step|btn|Goes one step back in the form|0
下一步|Next step|btn|Goes to the next step of the form|0
完成|Finish|btn|Ends the steps|1
启用|Enable|btn|Switches the item on so it can be used|1
停用|Disable|btn|Switches the item off; people can't use it any more|1
禁用|Disable|btn|Switches the item off; people can't use it any more|1
作废|Void|btn|Cancels the document for good; it stays in the list as void|2
清空|Clear all|btn|Removes everything that was entered|2
复制|Copy|btn|Makes a copy|0
粘贴|Paste|btn|Puts in what you copied|0
打印|Print|btn|Prints the page or document|0
发送|Send|btn|Sends the message or document|1
发布|Publish|btn|Makes it visible to everyone it is meant for|1
下发|Issue to lower levels|btn|Sends the task or policy down to states / stores|1
同步|Sync|btn|Copies the latest data from another system|1
分配|Allocate|btn|Gives stock, tasks or targets to someone|1
转交|Hand over|btn|Gives the pending item to another person|1
催办|Send a reminder|btn|Reminds the person who has to act|1
展开|Expand|btn|Shows more filters or rows|0
收起|Collapse|btn|Hides the extra filters or rows|0
更多|More|btn|Shows more options|0
全选|Select all|btn|Ticks every row|0
反选|Invert selection|btn|Ticks the rows that were not ticked|0
选择|Select|btn|Choose from a list|0
请选择|Please select|field|Drop-down: choose one value|0
请输入|Please enter|field|Box to type in|0
筛选|Filter|btn|Shows only the rows that match|0
高级搜索|Advanced search|btn|Shows more filters|0
高级筛选|Advanced filter|btn|Shows more filters|0
排序|Sort|btn|Changes the order of the rows|0
升序|Ascending|btn|Smallest or oldest first|0
降序|Descending|btn|Biggest or newest first|0
设置|Settings|menu|Options of this page or app|0
系统设置|System settings|menu|Options for the whole system|1
配置|Configuration|menu|Rules and options the system follows|1
列设置|Column settings|btn|Choose which columns are shown|0
自定义|Custom|btn|Set it up your own way|0
自定义列|Custom columns|btn|Choose which columns are shown|0
操作|Action|col|Buttons you can press for that row|0
登录|Log in|btn|Signs you in|0
退出登录|Log out|btn|Signs you out|0
退出|Exit|btn|Leaves this page or signs you out|0
注册|Register|btn|Makes a new account|1
忘记密码|Forgot password|btn|Starts a password reset|0
修改密码|Change password|btn|Sets a new password|1
验证码|Verification code (captcha / OTP)|field|Type the code shown in the picture or sent to you|0
获取验证码|Get code|btn|Sends an OTP to your mobile or e-mail|0
绑定|Link (bind)|btn|Connects two things, e.g. a phone number to an account|1
解绑|Unlink (unbind)|btn|Removes the connection|2
解锁|Unlock|btn|Opens something that was locked|1
锁定|Lock|btn|Stops changes or use|1
冻结|Freeze|btn|Stops the account, stock or amount from being used|1
解冻|Unfreeze|btn|Lets it be used again|1
预览|Preview|btn|Shows it before you save, print or send|0
开始|Start|btn|Starts it|0
结束|End|btn|Ends it|1
停止|Stop|btn|Stops it|1
继续|Continue|btn|Goes on|0
重试|Retry|btn|Tries the same thing again|0
跳过|Skip|btn|Goes on without this step|0
反审核|Un-approve (reopen)|btn|Reopens a record that was already approved|2
归档|Archive|btn|Moves old records out of the active list|1
恢复|Restore|btn|Brings a deleted or stopped item back|1
还原|Restore|btn|Puts it back to how it was|1
合并|Merge|btn|Joins records into one|2
拆分|Split|btn|Divides one record into several|1
关联|Link|btn|Connects this record to another|1
匹配|Match|btn|Pairs records that belong together|0
生成|Generate|btn|The system creates it for you|1
计算|Calculate|btn|Works out the numbers|0
扫码|Scan code|btn|Opens the camera to scan a barcode or QR|0
扫一扫|Scan|btn|Opens the camera to scan a barcode or QR|0
拍照|Take photo|btn|Opens the camera|0
相册|Album|btn|Choose a picture from the phone|0
分享|Share|btn|Sends it to someone|0
收藏|Add to favourites|btn|Keeps it in your quick list|0
点赞|Like|btn|Likes the post|0
评论|Comment|btn|Write a comment|0
回复|Reply|btn|Answer the message|0
转发|Forward|btn|Sends the message to another chat|0
签到|Check in|btn|Marks that you have arrived|1
签退|Check out|btn|Marks that you are leaving|1
打卡|Punch in / out|btn|Marks your attendance|1
首页|Home|menu|First screen of the system|0
系统首页|System home|menu|First screen of the system|0
工作台|Workplace|menu|Page with all the work apps|0
个人中心|My profile|menu|Your account and settings|0
消息中心|Message centre|menu|All system messages for you|0
帮助中心|Help centre|menu|Guides and answers|0
上一页|Previous page|btn|Shows the page before|0
下一页|Next page|btn|Shows the page after|0
尾页|Last page|btn|Goes to the last page|0
末页|Last page|btn|Goes to the last page|0
前往|Go to|btn|Jump to the page number you type|0
跳转|Jump to|btn|Goes to another page|0
页|page|unit||0
条|records|unit||0
台|units|unit|Number of phones|0
人|people|unit||0
元|yuan|unit|Chinese currency (¥)|0
天|days|unit||0
个|items|unit||0
次|times|unit||0
件|pcs|unit||0
家|stores|unit||0
笔|entries|unit||0
张|sheets|unit||0
小时|hours|unit||0
分钟|minutes|unit||0
秒|seconds|unit||0
月|month|unit||0
日|day|unit||0
年|year|unit||0
周|week|unit||0
万|× 10,000|unit|万 = 10,000|0
男|Male|text||0
女|Female|text||0
或|or|text||0
和|and|text||0
到|to|unit||0
共|Total|unit||0
至|to|unit|From … to …|0
跳至|Go to|btn|Jump to the page number you type|0
序号|No.|col|Row number|0
合计|Total|col|Sum of the column|0
小计|Subtotal|col|Sum of this group|0
总计|Grand total|col|Sum of everything|0
暂无数据|No data|msg|Nothing matches the filters, or you don't have access to this data|0
暂无记录|No records|msg|Nothing matches the filters|0
无数据|No data|msg|Nothing matches the filters|0
加载中|Loading|msg|Wait, the data is coming|0
没有更多了|No more items|msg|You reached the end of the list|0
全部|All|field|No filter: everything|0
是|Yes|status||0
否|No|status||0
有|Yes|status||0
无|None|status||0
备注|Remarks|field|Free text note|0
说明|Description|field|Explains the item|0
描述|Description|field|Explains the item|0
附件|Attachment|field|Files added to the record|0
图片|Picture|field||0
文件|File|field||0
名称|Name|col||0
编码|Code|col|Unique code in the system|0
编号|ID number|col|Unique number in the system|0
类型|Type|col||0
类别|Category|col||0
分类|Category|col||0
状态|Status|col|Which stage the record is in|0
级别|Level|col||0
等级|Tier|col|Grade such as A / B / C|0
数量|Quantity|col|How many units|0
金额|Amount|col|Money value|0
单价|Unit price|col|Price of one unit|0
总价|Total price|col||0
价格|Price|col||0
零售价|Retail price (MOP)|col|Price to the end customer|0
建议零售价|Recommended retail price|col|Price vivo suggests for the end customer|0
日期|Date|col||0
时间|Time|col||0
开始日期|Start date|field||0
结束日期|End date|field||0
开始时间|Start time|field||0
结束时间|End time|field||0
有效期|Validity period|field|From when to when it applies|0
生效时间|Effective from|field|When it starts to apply|0
失效时间|Expires on|field|When it stops applying|0
创建人|Created by|col||0
创建时间|Created on|col||0
更新人|Updated by|col||0
更新时间|Updated on|col||0
修改人|Changed by|col||0
修改时间|Changed on|col||0
操作人|Done by|col|The person who did it|0
操作时间|Done on|col|When it was done|0
提交人|Submitted by|col||0
提交时间|Submitted on|col||0
审核人|Reviewed by|col|The person who approved or rejected it|0
审核时间|Reviewed on|col||0
审核状态|Approval status|col|Waiting, approved or rejected|0
审核意见|Reviewer's comment|col|Why it was approved or rejected|0
审批人|Approver|col|The person who decides|0
审批状态|Approval status|col|Waiting, approved or rejected|0
申请人|Applicant|col|The person who raised the request|0
申请时间|Applied on|col||0
申请日期|Application date|col||0
负责人|Person in charge|col||0
联系人|Contact person|col||0
联系电话|Contact number|col||0
手机号|Mobile number|col||0
手机号码|Mobile number|col||0
电话|Phone number|col||0
邮箱|E-mail|col||0
地址|Address|col||0
姓名|Name of person|col||0
用户名|User name|col|Login name|0
账号|Account (login ID)|col||0
账户|Account|col||0
密码|Password|field||0
角色|Role|col|What this login is allowed to do|0
权限|Permission|col|What this login is allowed to see or do|0
权限设置|Permission settings|menu|Who can see or do what|1
权限管理|Permission management|menu|Who can see or do what|1
用户管理|User management|menu|Logins and their roles|1
国家|Country|col||0
省份|State / province|col||0
城市|City|col||0
区域|Area|col|Sales area|0
地区|Region|col||0
大区|Zone|col|A group of states|0
部门|Department|col||0
所属部门|Department|col|Department the person belongs to|0
所属代理商|Agent (state company)|col|State company it belongs to|0
所属门店|Store|col|Store it belongs to|0
所属区域|Area|col|Sales area it belongs to|0
所属公司|Company|col|Company it belongs to|0
启用中|Enabled|status|In use now|0
已启用|Enabled|status|In use now|0
已停用|Disabled|status|Not in use|0
已禁用|Disabled|status|Not in use|0
有效|Valid|status|In force|0
无效|Invalid|status|Not accepted or not in force|0
已失效|No longer valid|status||0
生效中|In effect|status|Applies now|0
未生效|Not yet in effect|status|Will apply later|0
草稿|Draft|status|Saved but not submitted|0
待提交|Not submitted yet|status|Still a draft|0
待审核|Waiting for approval|status|Someone must approve or reject it|0
待审批|Waiting for approval|status|Someone must approve or reject it|0
审核中|Under review|status|The approver has it now|0
审批中|Under approval|status|The approver has it now|0
审核通过|Approved|status|Accepted|0
审核不通过|Not approved|status|Rejected; see the reviewer's comment|0
已审核|Reviewed (approved)|status||0
已通过|Approved|status||0
已驳回|Rejected (sent back)|status|Correct it and submit again|0
已拒绝|Rejected|status||0
已撤回|Withdrawn|status|Taken back by the person who submitted it|0
已取消|Cancelled|status||0
已作废|Voided|status|Cancelled for good; can't be used|0
已完成|Completed|status||0
未完成|Not completed|status||0
进行中|In progress|status||0
未开始|Not started|status||0
已结束|Ended|status||0
已关闭|Closed|status||0
已过期|Expired|status||0
处理中|Being processed|status||0
待处理|Pending|status|Waiting for someone to act|0
已处理|Handled|status|Already dealt with|0
待确认|Waiting for confirmation|status||0
已确认|Confirmed|status||0
成功|Success|status||0
失败|Failed|status||0
部分成功|Partly successful|status|Some rows failed; download the error file|0
正常|Normal|status||0
异常|Abnormal|status|Something is wrong; needs checking|0
已读|Read|status||0
未读|Unread|status||0
已发送|Sent|status||0
待发货|Waiting to ship|status||0
已发货|Shipped|status||0
在途|In transit|status|Sent but not received yet|0
待收货|Waiting to be received|status||0
已收货|Received|status||0
已签收|Received (signed)|status||0
已入库|Received into stock|status||0
已出库|Sent out of stock|status||0
已激活|Activated|status|The customer has started using the phone|0
未激活|Not activated|status|The phone has not been switched on by a customer yet|0
已销售|Sold|status||0
未销售|Not sold|status||0
在库|In stock|status||0
已退货|Returned|status||0
已付款|Paid|status||0
未付款|Unpaid|status||0
已核销|Settled (claim closed)|status||0
已冻结|Frozen|status||0
已锁定|Locked|status||0
在职|Active employee|status||0
离职|Left the company|status||0
代理商|Agent (state company)|term|vivo's state company or distributor that supplies the retailers|0
代理|Agent (state company)|term|vivo's state company or distributor|0
一级代理|First-level agent (state company)|term|In India this is the vivo state company|0
一代|First-level agent (state company)|term|Short for 一级代理. vWork's English screens show it as “first-generation”, but it means the state company level|0
二级代理|Second-level agent|term|Distributor under the state company|0
经销商|Dealer|term|Company that buys from the agent and sells on|0
经销商编码|Dealer code|col|Unique code of the dealer / retailer|0
分销商|Distributor|term||0
零售商|Retailer|term|Shop owner who sells to customers|0
零售商编码|Retailer code|col|Unique code of the retailer|0
门店|Store|term|One outlet of a retailer|0
门店编码|Store code|col|Unique code of the store|0
门店名称|Store name|col||0
门店管理|Store management|menu|List of stores and their details|0
门店列表|Store list|menu|All stores|0
门店类型|Store type|col|E.g. exclusive store, multi-brand, chain|0
店铺|Shop|term||0
终端|Retail outlet|term|The shop floor where customers buy|0
渠道|Channel|term|Type of sales route: retail, chain, online…|0
渠道管理|Channel management|menu|Dealers, retailers and stores|0
渠道类型|Channel type|col|Retail, chain, online…|0
客户|Customer|term|Often the dealer or retailer, not the end user|0
客户管理|Customer management|menu|Dealers, retailers and stores|0
消费者|End customer|term|The person who buys the phone|0
专卖店|Exclusive store|term|Sells only vivo|0
体验店|Experience store|term||0
连锁|Chain store|term|LFR chain|0
运营商|Telecom operator|term||0
分公司|Branch (state company)|term||0
公司|Company|term||0
总部|Head office|term||0
仓库|Warehouse|term||0
库存|Stock|term|Units not sold yet|0
库存管理|Stock management|menu|Stock in, stock out and balance|0
库存查询|Stock query|menu|See how many units are where|0
库存数量|Stock quantity|col||0
库存状态|Stock status|col||0
库龄|Stock ageing|col|How many days the unit has been in stock|0
进货|Purchase (stock bought)|term||0
进销存|Purchase, sales & stock|menu|Stock in, sold and balance|0
进销存明细|Purchase / sales / stock details|menu|Row by row list of stock in, sold and balance|0
入库|Stock in|term|Units received|0
入库单|Stock-in order|term|Document for units received|0
出库|Stock out|term|Units sent out|0
出库单|Stock-out order|term|Document for units sent out|0
调拨|Stock transfer|term|Moving units from one store or agent to another|0
调拨管理|Transfer management|menu|Requests to move stock between stores or agents|0
调拨单|Transfer order|term|Document for moving stock|0
退货|Return|term|Units sent back|0
退货单|Return order|term||0
换货|Exchange of goods|term||0
盘点|Stock count|term|Checking the physical stock against the system|0
订单|Order|term||0
订单号|Order number|col||0
订单管理|Order management|menu||0
下单|Place an order|btn||1
发货|Ship|btn|Marks the goods as sent|1
收货|Receive goods|btn|Marks the goods as received|1
物流|Logistics|term||0
快递单号|Courier tracking number|col||0
批次|Batch|col||0
串号|IMEI|term|The 15-digit number of the phone|0
串号查询|IMEI query|menu|See everything about one IMEI|0
串号管理|IMEI management|menu||0
串码|IMEI|term|The 15-digit number of the phone|0
条码|Barcode|term||0
物料|Material (SKU / POSM)|term|In product screens: the SKU. In store screens: branding material|0
物料编码|Material code|col|Code of the exact SKU (model + colour + memory)|0
机型|Phone model|col||0
型号|Model|col||0
产品|Product|term||0
产品名称|Product name|col||0
产品编码|Product code|col||0
产品管理|Product management|menu||0
商品|Goods|term||0
颜色|Colour|col||0
内存|Memory (RAM + storage)|col||0
版本|Version|col||0
配件|Accessory|term||0
样机|Demo phone|term|Live demo unit kept in the store|0
演示机|Demo phone|term|Live demo unit kept in the store|0
赠品|Free gift|term||0
激活|Activation|term|The phone is switched on and registered for the first time|0
激活时间|Activation time|col|When the phone was first used|0
激活日期|Activation date|col|When the phone was first used|0
激活状态|Activation status|col|Activated or not|0
激活明细|Activation details|menu|List of activated IMEIs|0
激活量|Activations|col|How many phones were activated|0
销量|Units sold|col||0
销售|Sales|term||0
销售额|Sales value|col||0
销售时间|Sold on|col||0
销售明细|Sales details|menu|Row by row list of units sold|0
零售|Retail sales|term|Sold to end customers|0
零售管理|Retail management|menu|Sales to end customers|0
批发|Wholesale|term|Sold to dealers|0
提货|Pick up stock (sell-in)|term|Dealer takes units from the agent|0
上报|Report (upload)|btn|Send the numbers to the system|1
销量上报|Sales reporting|menu|Upload units sold|1
串货|Cross-area selling|term|Units sold outside the area they were billed to (a hygiene violation)|0
窜货|Cross-area selling|term|Units sold outside the area they were billed to (a hygiene violation)|0
市场秩序|Market hygiene|term|Rules on area, price and pre-activation|0
价格保护|Price protection|term|Compensation for stock when a price drops|0
价保|Price protection|term|Compensation for stock when a price drops|0
调价|Price change|term||0
返利|Rebate (payout)|term|Money paid to dealers / retailers for reaching a target or scheme|0
返点|Rebate rate|term|Percentage paid back|0
奖励|Incentive|term||0
提成|Sales commission|term||0
佣金|Commission|term||0
政策|Policy (scheme)|term||0
促销|Promotion|term||0
活动|Campaign|term|Offer or event for a period|0
方案|Scheme / plan|term||0
目标|Target|col||0
达成|Achievement|col||0
达成率|Achievement %|col|Achieved ÷ target|0
完成率|Completion %|col|Done ÷ target|0
同比|vs last year|col|Change against the same period last year|0
环比|vs previous period|col|Change against last month or last week|0
占比|Share %|col|Part of the total|0
排名|Rank|col||0
核销|Settle (verify and close)|btn|Checks the claim or coupon and closes it|1
结算|Settlement|term|Working out and paying what is due|1
对账|Reconciliation|term|Checking that both sides' numbers match|0
报销|Expense claim|term||0
报销申请|Expense claim request|menu||0
费用|Expense|col||0
预算|Budget|col||0
发票|Invoice|term||0
发票号|Invoice number|col||0
付款|Payment|term||1
收款|Payment received|term||0
退款|Refund|term||1
余额|Balance|col||0
账单|Bill|term||0
税率|Tax rate|col||0
导购|Promoter|term|vivo's in-store sales person|0
导购员|Promoter|term|vivo's in-store sales person|0
促销员|Promoter|term|vivo's in-store sales person|0
店员|Store staff|term||0
店长|Store manager|term||0
督导|Field supervisor|term|Leads the promoters of an area|0
业务员|Sales representative|term||0
业务|Business|term||0
培训|Training|term||0
员工|Employee|term||0
工号|Employee ID|col||0
岗位|Position|col||0
职位|Job title|col||0
组织架构|Organisation structure|menu||0
上级|Manager|term|The person or level above|0
下级|Team below|term|The person or level below|0
巡店|Store visit|term|Field staff visit to a store|0
巡店记录|Store visit records|menu|Who visited which store and when|0
门店巡检|Store inspection|menu|Checklist during a store visit|0
拜访|Visit|term||0
访问|Access / visit|term|In system logs: opening a page or module|0
访问明细|Access details|menu|Log of who opened which module and when|0
访问人员|User who opened it|col||0
访问模块|Module opened|col||0
访问次数|Times opened|col||0
访问时间|Access time|col||0
访问日期|Access date|field||0
陈列|Display|term|How phones and material are shown in the store|0
门头|Shop signboard|term||0
分期|EMI (instalment)|term||0
分期付款|EMI (pay in instalments)|term||0
分期业务|EMI business|menu|IMEIs, partners and rules for EMI|0
分期配置|EMI configuration|menu|Which models and partners can do EMI|1
分期产品|EMI product|term|Model that is allowed for EMI|0
金融|Finance|term||0
金融公司|Finance company|col|Bajaj, HDB, TVS…|0
金融方案|Finance scheme|term||0
首付|Down payment|col||0
免息|Zero interest (no-cost EMI)|term||0
贴息|Interest subvention|term|vivo or the dealer pays the interest|0
利率|Interest rate|col||0
期数|Number of instalments|col|Tenure in months|0
手续费|Processing fee|col||0
以旧换新|Exchange (trade-in)|term|Old phone given in for a new one|0
旧机|Old phone|term||0
新机|New phone|term||0
回购|Buyback|term||0
碎屏险|Screen damage protection|term||0
延保|Extended warranty|term||0
优惠|Offer|term||0
优惠券|Coupon|term||0
银行|Bank|term||0
合作方|Partner|term||0
合作伙伴|Partner|term||0
服务商|Service provider (partner)|term||0
验证|Validate|btn|Checks if it is allowed|0
校验|Check|btn|The system checks the data|0
占用|In use (blocked)|status|The IMEI is already taken by another EMI / offer|0
已占用|Already in use (blocked)|status|The IMEI is already taken by another EMI / offer|0
释放|Release (unblock)|btn|Frees the IMEI so it can be used again|1
黑名单|Blacklist|term|Items that are not allowed|0
白名单|Whitelist|term|Items that are always allowed|0
报表|Report|term||0
报表中心|Report centre|menu|All reports|0
数据报表|Data reports|menu||0
看板|Dashboard|term||0
数据看板|Data dashboard|menu||0
指标|Metric|term|A number that is measured|0
维度|Dimension|term|How a number is split: by state, model, date…|0
明细|Details (row by row)|term|The full list, not the summary|0
汇总|Summary|term|Totals by group|0
统计|Statistics|menu||0
趋势|Trend|term||0
数据集|Dataset|term||0
数据源|Data source|term||0
数据连接|Data connection|menu||0
字段|Field|term|One column of data|0
字段名|Field name|col||0
字段类型|Field type|col|Text, number, date…|0
字段设置|Field settings|btn||0
原名|Original name|col||0
别名|Alias (display name)|col||0
运行查询|Run query|btn|Runs the SQL and shows the rows|0
自定义SQL|Custom SQL|menu|Write your own query|0
查询缓存|Query cache|term|Saved result, so the report opens faster|0
数据预览|Data preview|btn|Shows the first rows|0
个人空间|My space|menu|Your own datasets and dashboards|0
我的看板|My dashboards|menu||0
本地上传|Local upload|btn|Add an Excel / CSV as data|1
敏捷BI|Agile BI|term|vivo's self-service BI tool|0
流程|Process|term||0
流程中心|Process centre|menu|All approval forms|0
审批流程|Approval flow|term|The people who must approve, in order|0
发起流程|Start a request|btn||1
我的申请|My requests|menu|What you submitted|0
待办|To-do|menu|Waiting for you|0
我的待办|My to-dos|menu|Waiting for you|0
待办事项|To-do items|menu|Waiting for you|0
已办|Done by me|menu|What you already handled|0
抄送|CC|term|Copied for information|0
加签|Add an approver|btn||1
转签|Pass the approval on|btn|Another person approves instead of you|1
会签|Joint approval|term|Everyone listed must approve|0
节点|Step|term|One step of the flow|0
当前节点|Current step|col||0
处理人|Handled by|col|Who has it now|0
处理时间|Handled on|col||0
单据|Document|term||0
单号|Document number|col||0
表单|Form|term||0
请假|Leave|term||0
请假申请|Leave request|menu||0
出差|Business trip|term||0
出差申请|Business trip request|menu||0
加班|Overtime|term||0
考勤|Attendance|menu||0
考勤打卡|Attendance punch|menu|Punch in and out|1
常用应用|Frequently used apps|menu||0
通讯录|Contacts|menu||0
日程|Schedule|menu||0
会议|Meeting|menu||0
公告|Announcement|menu||0
公告通知|Announcements|menu||0
通知|Notice|menu||0
消息|Messages|menu||0
群聊|Group chat|term||0
系统|System|term||0
系统异常|System error|msg|Something failed on the server; try again, then tell IT|0
系统繁忙|System is busy|msg|Wait a minute and try again|0
系统繁忙，请稍后再试|System is busy, please try again later|msg|Wait a minute and try again|0
网络异常|Network error|msg|Check the internet and try again|0
网络异常，请稍后重试|Network error, please try again later|msg|Check the internet and try again|0
网络错误|Network error|msg|Check the internet and try again|0
请求超时|Request timed out|msg|The server took too long; try again with fewer days or rows|0
服务器错误|Server error|msg|Try again, then tell IT with the time and a screenshot|0
服务不可用|Service unavailable|msg|The service is down; try later|0
接口|API (interface)|term|How two systems talk to each other|0
接口异常|API error|msg|The other system did not answer correctly|0
参数错误|Wrong parameter|msg|A value in the request is not accepted|0
缺少参数|Missing parameter|msg|A required value was not sent|0
签名错误|Wrong signature|msg|The API signature (gwSignature) doesn't match|0
验签失败|Signature check failed|msg|The API signature (gwSignature) doesn't match|0
无权限|No permission|msg|Your login is not allowed to do this; ask the admin for the role|0
没有权限|No permission|msg|Your login is not allowed to do this; ask the admin for the role|0
暂无权限|No permission yet|msg|Your login is not allowed to do this; ask the admin for the role|0
权限不足|Not enough permission|msg|Your login is not allowed to do this; ask the admin for the role|0
登录已过期|Login has expired|msg|Log in again|0
登录失效|Login has expired|msg|Log in again|0
请重新登录|Please log in again|msg||0
账号或密码错误|Wrong user name or password|msg||0
验证码错误|Wrong verification code|msg|Type the captcha / OTP again|0
数据不存在|Data doesn't exist|msg||0
已存在|Already exists|msg|The same record is already there|0
重复提交|Submitted twice|msg||0
请勿重复提交|Please don't submit twice|msg|It was already sent; wait|0
必填|Required|msg|This field can't be blank|0
必填项|Required field|msg|This field can't be blank|0
不能为空|can't be blank|msg|Fill this field|0
格式错误|Wrong format|msg|Check how the value must be written|0
格式不正确|Wrong format|msg|Check how the value must be written|0
文件过大|File is too big|msg||0
上传失败|Upload failed|msg||0
上传成功|Uploaded successfully|msg||0
导入失败|Import failed|msg|Download the error file to see which rows|0
导入成功|Imported successfully|msg||0
导出成功|Exported successfully|msg||0
提交成功|Submitted successfully|msg||0
提交失败|Submit failed|msg|Not sent; read the reason next to it|0
操作成功|Done successfully|msg||0
操作失败|Action failed|msg|Nothing was changed; read the reason|0
保存成功|Saved|msg||0
保存失败|Couldn't save|msg||0
删除成功|Deleted|msg||0
温馨提示|Please note|msg||0
提示|Notice|msg||0
警告|Warning|msg||0
错误|Error|msg||0
错误码|Error code|col||0
错误信息|Error message|col||0
失败原因|Reason for failure|col||0
原因|Reason|col||0
日志|Log|menu||0
操作日志|Activity log|menu|Who did what and when|0
接口日志|API log|menu|Every API call with request and answer|0
请求参数|Request parameters|col|What the partner sent|0
响应参数|Response parameters|col|What vivo answered|0
请求时间|Request time|col||0
响应时间|Response time|col|How long the answer took|0
版本更新|App update|msg||0
系统维护|System maintenance|msg|The system is down for work; try later|0
串号不存在|IMEI doesn't exist|msg|vivo has no phone with this IMEI; check the digits|0
串号已激活|IMEI is already activated|msg||0
串号已占用|IMEI is already in use (blocked)|msg|Another EMI or offer already holds this IMEI|0
商业创新部|Business Innovation dept.|dept||0
销售部|Sales dept.|dept||0
销售运营部|Sales operations dept.|dept||0
渠道管理部|Channel management dept.|dept||0
市场部|Marketing dept.|dept||0
财务部|Finance dept.|dept||0
人力资源部|HR dept.|dept||0
售后|After-sales service|dept||0
客服|Customer service|dept||0
印度|India|term||0
你好|Hello|chat||0
您好|Hello|chat|Polite form|0
谢谢|Thank you|chat||0
收到|Noted|chat|“I have received your message”|0
好的|OK|chat||0
辛苦了|Thank you for your hard work|chat|Common polite closing|0
请查收|Please check|chat|Said when a file or message is sent|0
稍等|One moment|chat||0
上线|Go live|term|Release to real users|1
测试环境|Test environment (UAT)|term||0
生产环境|Production (live system)|term||0
正式环境|Production (live system)|term||0
需求|Requirement|term|What the business wants IT to build|0
排期|Development schedule|term|When IT plans to build it|0
评审|Review meeting|term|IT checks the requirement before accepting it|0
开发中|In development|status||0
联调|Joint testing with the partner|term|Both sides test the API together|0
提测|Handed over for testing|status||0
灰度|Gradual roll-out|term|Released to a few users first|0
回滚|Roll back|btn|Goes back to the old version|2
优化|Improvement|term||0
修复|Fix|term||0
问题|Issue|term||0
解决方案|Solution|term||0
截图|Screenshot|term||0
文件预览|File preview|menu||0
剩余|Remaining|col||0
本月|This month|field||0
上月|Last month|field||0
今日|Today|field||0
今天|Today|field||0
昨日|Yesterday|field||0
本周|This week|field||0
本年|This year|field||0
自动|Automatic|field||0
手动|Manual|field||0
默认|Default|field||0
其他|Other|field||0
其它|Other|field||0
管理|Management|menu||0
销售管理|Sales management|menu||0
费用管理|Expense management|menu||0
活动管理|Campaign management|menu||0
目标管理|Target management|menu||0
基础数据|Master data|menu|Basic lists the system uses|0
基础信息|Basic information|title||0
基本信息|Basic information|title||0
同意|Agree (approve)|btn|Approves the request; it goes to the next person|1
申请单|Request form|term||0
申请|Request|btn|Raises a request|1
紧急程度|Urgency|col||0
非常紧急|Very urgent|status||0
紧急|Urgent|status||0
一般|Normal|status||0
当前处理人|Now with|col|The person who has to act|0
需求名称|Requirement name|col||0
需求描述|Requirement description|col||0
需求评审|Requirement review|status||0
开发排期|Development schedule|status||0
测试验收|Testing and sign-off|status||0
部门经理审批|Department manager approval|status||0
发起申请|Request raised|status||0
预计上线时间|Expected go-live date|col||0
开发负责人|Development lead|col||0
盘点单号|Stock count number|col||0
继续盘点|Continue the stock count|btn||1
库存盘点|Stock count|menu|Check the physical stock against the system|0
所属仓库|Warehouse|col|Warehouse it belongs to|0
应盘数量|Quantity to count|col|What the system says should be there|0
实盘数量|Counted quantity|col|What was really found|0
差异数量|Difference|col|Counted minus expected|0
作废单据|Void the document|btn|Cancels the document for good|2
撤回申请|Withdraw the request|btn|Takes back your request before it is approved|1
查看更多|See more|btn||0
立即登录|Log in now|btn||0
联系客服|Contact support|btn||0
门店库存|Store stock|menu|Phones each store has right now|0
库存总量|Total stock|col|All phones in stock|0
库存明细|Stock details|tab|The stock list, phone by phone or model by model|0
按门店汇总|Summary by store|tab|One line per store|0
按机型汇总|Summary by model|tab|One line per phone model|0
按代理商汇总|Summary by agent|tab|One line per state company (agent)|0
首次激活日期|First activation date|col|The day the phone was switched on for the first time|0
首次激活时间|First activation time|col|When the phone was switched on for the first time|0
是否延迟激活|Late activation?|col|Yes = activated later than the allowed days after sale|0
延迟激活|Late activation|term|Activated later than the allowed days after sale|0
是否激活|Activated?|col|Yes = the customer has started using the phone|0
激活渠道|Activation channel|col|Channel the activated phone belongs to|0
激活国家|Activation country|col|Country where the phone was activated|0
激活城市|Activation city|col|City where the phone was activated|0
激活数量|Activation qty|col|Number of phones activated|0
分期管理|EMI management|menu|EMI (instalment) screens|0
分期验证|EMI validation|menu|Checks a phone before an EMI loan|0
分期验证明细|EMI validation details|menu|Every EMI validation, one line per IMEI|0
分期激活|EMI activation|col|Activation of a phone sold on EMI|0
分期期数|Instalments (months)|col|Number of monthly payments|0
分期金额|EMI amount|col|Amount paid in instalments|0
首付金额|Down payment|col|Amount paid at the start|0
首付比例|Down payment %|col|Share of the price paid at the start|0
月供|Monthly instalment|col|Amount to pay each month|0
贷款|Loan|term|Money financed for the phone|0
贷款编号|Loan number|col|ID of the loan at the finance company|0
贷款金额|Loan amount|col|Amount financed|0
放款|Loan payout|term|The finance company pays out the loan|0
放款时间|Loan payout time|col|When the finance company paid out|0
还款|Repayment|term|Paying back the loan|0
还款状态|Repayment status|col|Whether instalments are being paid|0
逾期|Overdue|status|Payment is late|0
逾期天数|Days overdue|col|How many days the payment is late|0
金融机构|Finance company|col|Bank or finance partner|0
调拨审批|Stock transfer approval|menu|Requests to move stock, waiting for a decision|0
调拨明细|Stock transfer details|menu|Phones moved between stores or warehouses|0
调拨申请|Stock transfer request|menu|Ask to move stock to another store or warehouse|0
经销商管理|Dealer management|menu|Dealer (retailer) records|0
代理商管理|Agent management|menu|State company (agent) records|0
部门管理|Department management|menu|Departments of the company|0
岗位管理|Job position management|menu|Job positions and their rights|0
角色管理|Role management|menu|Which role may see and do what|0
菜单管理|Menu management|menu|Menu items of the system (admin)|0
系统管理|System management|menu|Settings for administrators|0
数据字典|Code list|menu|Lists of fixed values used in drop-downs|0
日志管理|Log management|menu|Records of what happened in the system|0
登录日志|Login log|menu|Who logged in, when and from where|0
定时任务|Scheduled job|menu|Jobs that run by themselves at a set time|0
接口管理|API management|menu|Connections with other systems|0
接口名称|API name|col|Name of the connection|0
接口地址|API address (URL)|col|Web address the call goes to|0
接口文档|API document|menu|How to use the API|0
调用时间|Call time|col|When the API was called|0
调用次数|Number of calls|col|How often the API was called|0
返回结果|Response|col|What the other system answered|0
返回信息|Response message|col|Message the other system answered with|0
状态码|Status code|col|Result number of the call (200 = OK)|0
错误代码|Error code|col|Number or name of the error|0
通知公告|Notices|menu|News and announcements|0
我的审批|My approvals|menu|Requests waiting for you, or decided by you|0
已办事项|Done items|menu|Tasks you have finished|0
流程名称|Process name|col|Name of the approval process|0
流程编号|Process No.|col|Number of the approval request|0
流程状态|Process status|col|Where the request is now|0
申请部门|Requesting department|col|Department that asked|0
申请理由|Reason for the request|col|Why it was asked|0
审批时间|Approval time|col|When it was decided|0
审批意见|Approver's comment|col|What the approver wrote|0
审批记录|Approval history|tab|Who decided what, and when|0
审批通过|Approved|status|The request was accepted|0
审批驳回|Rejected|status|The request was sent back|0
审批拒绝|Rejected|status|The request was refused|0
提交审批|Submit for approval|btn|Sends it to the approver|1
转办|Hand over|btn|Gives the task to someone else|1
销售订单|Sales order|menu|Order from a dealer or store|0
采购订单|Purchase order|menu|Order placed with the supplier|0
订单编号|Order No.|col|Number of the order|0
订单状态|Order status|col|Stage of the order|0
订单日期|Order date|col|Day of the order|0
订单数量|Order qty|col|Number of phones ordered|0
下单时间|Order time|col|When the order was placed|0
发货时间|Shipping time|col|When the goods were sent|0
发货数量|Shipped qty|col|Number of phones sent|0
收货时间|Receiving time|col|When the goods arrived|0
收货数量|Received qty|col|Number of phones received|0
出库时间|Stock-out time|col|When the phone left the warehouse|0
入库时间|Stock-in time|col|When the phone came into the warehouse|0
出库数量|Stock-out qty|col|Number of phones that left|0
入库数量|Stock-in qty|col|Number of phones that came in|0
退货管理|Returns|menu|Goods sent back|0
退货原因|Reason for return|col|Why it was sent back|0
退货数量|Returned qty|col|Number of phones sent back|0
盘点单|Stock count sheet|menu|List for counting the stock|0
盘点计划|Stock count plan|menu|When and where stock is counted|0
盘盈|Surplus (count)|col|Counted more than the system shows|0
盘亏|Shortage (count)|col|Counted less than the system shows|0
可用库存|Available stock|col|Stock that can be sold or moved|0
在途库存|Stock in transit|col|Sent but not received yet|0
锁定库存|Reserved stock|col|Kept for an order, can't be used|0
安全库存|Safety stock|col|Lowest stock to keep|0
期初库存|Opening stock|col|Stock at the start of the period|0
期末库存|Closing stock|col|Stock at the end of the period|0
库龄分析|Stock ageing|menu|How long phones have been in stock|0
滞销|Slow-moving|status|Not selling for a long time|0
价保申请|Price protection claim|menu|Ask for the difference after a price drop|0
价保金额|Price protection amount|col|Difference paid after a price drop|0
返利管理|Rebate (payout) management|menu|Dealer and store payouts|0
返利政策|Rebate (payout) policy|menu|Rules of the payout|0
返利金额|Rebate (payout) amount|col|Amount to be paid out|0
返利比例|Rebate (payout) %|col|Payout as a share of sales|0
返利明细|Rebate (payout) details|menu|Payout, line by line|0
返利计算|Rebate (payout) calculation|menu|Works out the payout|0
核销金额|Settled amount|col|Amount checked and closed|0
核销状态|Settlement status|col|Whether the claim is checked and closed|0
核销时间|Settlement time|col|When the claim was closed|0
结算单|Settlement sheet|menu|Amounts to be paid, in one sheet|0
结算金额|Settlement amount|col|Amount to be paid|0
结算状态|Settlement status|col|Paid, or still open|0
对账单|Account statement|menu|List to compare both sides' figures|0
付款状态|Payment status|col|Paid or not|0
付款时间|Payment time|col|When it was paid|0
付款方式|Payment method|col|Cash, card, EMI …|0
支付方式|Payment method|col|Cash, card, EMI …|0
支付金额|Paid amount|col|Amount paid|0
支付状态|Payment status|col|Paid or not|0
待付款|Waiting for payment|status|Not paid yet|0
开票状态|Invoice status|col|Whether the invoice is made|0
含税|Incl. tax|term|Tax is in the price|0
不含税|Excl. tax|term|Tax is not in the price|0
总金额|Total amount|col|Sum of the money|0
优惠金额|Discount amount|col|Money taken off the price|0
折扣|Discount|col|Money or % taken off|0
实付金额|Amount paid|col|What was paid in the end|0
批发价|Wholesale price|col|Price for dealers|0
产品型号|Product model|col|Model of the phone|0
产品类型|Product type|col|Phone, accessory, IoT …|0
产品系列|Product series|col|V, Y, T, X series …|0
物料名称|Material name|col|Name of the item|0
物料类型|Material type|col|Kind of item|0
规格|Specification|col|Size, memory or type|0
品牌|Brand|col|Brand name|0
系列|Series|col|V, Y, T, X series …|0
客户名称|Customer name|col|Name of the customer|0
客户编码|Customer code|col|Unique code of the customer|0
客户类型|Customer type|col|Kind of customer|0
客户等级|Customer tier|col|Level of the customer|0
详细地址|Full address|col|Street and house number|0
邮编|PIN code|col|Postal code|0
店铺名称|Shop name|col|Name of the shop|0
店铺类型|Shop type|col|Kind of shop|0
店铺等级|Shop tier|col|Level of the shop|0
门店等级|Store tier|col|Level of the store (slab)|0
门店状态|Store status|col|Open, closed or stopped|0
门店地址|Store address|col|Where the store is|0
门店数量|Number of stores|col|How many stores|0
渠道名称|Channel name|col|Name of the sales channel|0
一级渠道|Channel level 1|col|Main channel (for example Online / Offline)|0
二级渠道|Channel level 2|col|Channel inside the main channel|0
代理商名称|Agent name|col|Name of the state company|0
代理商编码|Agent code|col|Code of the state company|0
经销商名称|Dealer name|col|Name of the dealer|0
经销商等级|Dealer tier|col|Level of the dealer (slab)|0
导购编码|Promoter code|col|Code of the promoter (VBA)|0
导购姓名|Promoter name|col|Name of the promoter (VBA)|0
导购管理|Promoter management|menu|Promoter (VBA) records|0
营业时间|Opening hours|col|When the store is open|0
生效|In force|status|Works from now or from the date shown|0
失效|Expired|status|No longer works|0
已生效|In force|status|Works now|0
上传附件|Upload attachment|btn|Adds a file from your computer|0
批量操作|Bulk action|btn|Does one thing for all ticked rows|0
批量解锁|Bulk unlock|btn|Releases all ticked phones|1
批量审核|Bulk review|btn|Decides on all ticked rows|1
批量审批|Bulk approve|btn|Decides on all ticked rows|1
导入模板|Import template|btn|Excel file with the right columns|0
导入结果|Import result|title|Which rows went in, and which failed|0
导出数据|Export data|btn|Downloads the list as a file|0
导出中|Exporting|msg|The file is being made — wait|0
导出任务|Export jobs|menu|Files being made, and ready to download|0
下载中心|Download centre|menu|Your exported files|0
更多筛选|More filters|btn|Shows the other filters|0
返回列表|Back to the list|btn|Goes back to the list|0
参数设置|Parameter settings|menu|Values the system works with|0
日报|Daily report|menu|Figures per day|0
周报|Weekly report|menu|Figures per week|0
月报|Monthly report|menu|Figures per month|0
数据分析|Data analysis|menu|Charts and figures|0
数据明细|Data details|tab|The rows behind the figures|0
仪表盘|Dashboard|menu|Main figures on one page|0
筛选条件|Filters|title|What the list is limited to|0
图表类型|Chart type|field|Bar, line, pie, table …|0
字段名称|Field name|col|Name of the column|0
计算字段|Calculated field|btn|A column worked out with a formula|0
左连接|Left join|term|Keeps every row of the first table|0
内连接|Inner join|term|Keeps only rows found in both tables|0
表名|Table name|col|Name of the data table|0
预警|Alert|menu|Warning when a figure passes a limit|0
预警规则|Alert rule|menu|When a warning is sent|0
异常原因|Reason for the exception|col|Why it isn't normal|0
异常数据|Abnormal data|title|Rows that look wrong|0
设备锁|Device lock|term|Locks a phone when EMI isn't paid|0
锁机|Lock the phone|btn|The phone stops working for the customer|1
未锁定|Not locked|status|The phone is free|0
已解锁|Unlocked|status|The phone is free again|0
解锁时间|Unlock time|col|When the phone was released|0
解锁原因|Reason for unlocking|col|Why the phone was released|0
锁定时间|Lock time|col|When the phone was locked|0
锁定原因|Reason for the lock|col|Why the phone was locked|0
签收|Received (signed)|status|The receiver confirmed the delivery|0
物流单号|Tracking No.|col|Number to follow the parcel|0
快递公司|Courier company|col|Who delivers the parcel|0
排班|Shift plan|menu|Who works when|0
工资|Salary|menu|Pay|0
考试|Exam|menu|Test after a training|0
考核|Performance review|menu|How work is judged|0
绩效|Performance|menu|Result against the target|0
任务|Task|term|Work to do|0
任务名称|Task name|col|Name of the task|0
任务状态|Task status|col|Stage of the task|0
任务类型|Task type|col|Kind of task|0
已提交|Submitted|status|Sent|0
未提交|Not submitted|status|Not sent yet|0
全部已读|Mark all as read|btn|Clears the unread dots|0
业务类型|Business type|col|Kind of business|0
业务日期|Business date|col|Day the business was done|0
单据编号|Document No.|col|Number of the document|0
单据类型|Document type|col|Kind of document|0
单据状态|Document status|col|Stage of the document|0
来源单号|Source document No.|col|Document this one comes from|0
备注信息|Remarks|col|Extra notes|0
是否有效|Valid?|col|Yes = in use|0
是否启用|Enabled?|col|Yes = switched on|0
是否样机|Demo phone?|col|Yes = a demo (display) phone|0
是否预激活|Pre-activated?|col|Yes = activated before it was sold|0
预激活|Pre-activation|term|Activated before it was sold|0
销售日期|Sale date|col|Day of the sale|0
销售数量|Units sold|col|Number of phones sold|0
销售价格|Selling price|col|Price of the sale|0
销售渠道|Sales channel|col|Where it was sold|0
销售上报|Sales report|menu|Sales entered by the store|0
上报时间|Report time|col|When it was entered|0
上报状态|Report status|col|Whether it was entered|0
数据来源|Data source|col|Where the figures come from|0
统计时间|Period|field|Days the figures are for|0
统计周期|Period|field|Days the figures are for|0
截止时间|Deadline|col|Last moment|0
截止日期|Closing date|col|Last day|0
剩余时间|Time left|col|How long is left|0
处理结果|Result|col|What came out|0
处理意见|Decision / comment|col|What the person decided or wrote|0
查询条件|Search filters|title|What to look for|0
查询结果|Search result|title|What was found|0
操作类型|Action type|col|What was done|0
操作记录|History|tab|Who did what, and when|0
操作说明|Instructions|title|How to do it|0
查询失败|Search failed|msg|Try again, or change the filters|0
无权限访问|No access|msg|Ask your admin for this right|0
请先选择数据|Tick a row first|msg|Nothing is selected|0
请至少选择一条数据|Tick at least one row|msg|Nothing is selected|0
确定删除吗|Delete this?|msg|OK deletes it for good|2
是否确认删除|Delete this?|msg|OK deletes it for good|2
此操作将永久删除该记录，是否继续？|This deletes the record for good. Continue?|msg|OK deletes it and it can't be undone|2
该串号不属于当前门店|This IMEI doesn't belong to this store|msg|The phone is booked to another store|0
该串号已激活|This IMEI is already activated|msg|The phone is already in use|0
该串号不存在|This IMEI doesn't exist|msg|Check the number, or the phone isn't in the system|0
该串号已被锁定|This IMEI is locked|msg|Another EMI or request holds the phone|0
串号不能为空|IMEI is missing|msg|Fill in the IMEI|0
串号格式错误|Wrong IMEI format|msg|An IMEI has 15 digits|0
门店编码不能为空|Store code is missing|msg|Fill in the store code|0
`;
export const MB_SEED = RAW.trim().split("\n").map((l) => { const p = l.split("|"); return { z: p[0].trim(), e: (p[1] || "").trim(), k: (p[2] || "term").trim(), d: (p[3] || "").trim(), r: +p[4] || 0 }; }).filter((x) => x.z && x.e);

const CJK = "\\u3400-\\u9fff\\uf900-\\ufaff";
export const hasZh = (s) => new RegExp("[" + CJK + "]").test(String(s == null ? "" : s));
export const zhCount = (s) => (String(s == null ? "" : s).match(new RegExp("[" + CJK + "]", "g")) || []).length;
// one spelling for lookups: no spaces between Chinese characters, half-width punctuation, no trailing colon / star
export function normZ(s) {
  let x = String(s == null ? "" : s).replace(/[\u200b-\u200d\ufeff\u00a0]/g, " ").replace(/\s+/g, " ").trim();
  x = x.replace(new RegExp("([" + CJK + "，。！？；：、（）])\\s+(?=[" + CJK + "，。！？；：、（）])", "g"), "$1");
  x = x.replace(/^[*＊•·\s]+/, "").replace(/^[-—]+(?![\d.])\s*/, "").replace(/[*＊：:\s]+$/, "");
  return x.replace(/:/g, "：").replace(/,/g, "，").replace(/\(/g, "（").replace(/\)/g, "）").replace(/([0-9])，(?=[0-9]{3})/g, "$1,").replace(/([0-9])：(?=[0-9])/g, "$1:");
}
// Chinese numbers people misread: 万 = 10,000 · 亿 = 100,000,000
export function wan(s) {
  const out = []; const re = /(\d[\d,]*(?:\.\d+)?)\s*(万亿|亿|万)/g; let m;
  while ((m = re.exec(String(s)))) { const n = parseFloat(m[1].replace(/,/g, "")) * (m[2] === "万" ? 1e4 : m[2] === "亿" ? 1e8 : 1e12); if (isFinite(n)) out.push({ t: m[0], n: Math.round(n * 100) / 100 }); }
  return out;
}
export const numEn = (n) => { const [a, b] = String(Math.round(n * 100) / 100).split("."); return a.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (b ? "." + b : ""); };
const MON = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// fixed shapes on every screen — worked out by rule, never by AI
export function pattern(z0) {
  const z = normZ(z0); let m;
  if ((m = z.match(/^共\s*([\d,]+)\s*(条|项|个)(记录|数据|结果)?$/))) return { e: m[1] + " records in total", k: "unit", d: "How many rows match the filters" };
  if ((m = z.match(/^共\s*([\d,]+)\s*页$/))) return { e: m[1] + " pages", k: "unit", d: "" };
  if ((m = z.match(/^([\d,]+)\s*(条|项)\s*\/\s*页$/))) return { e: m[1] + " / page", k: "field", d: "How many rows are shown on one page" };
  if ((m = z.match(/^第\s*(\d+)\s*页$/))) return { e: "Page " + m[1], k: "unit", d: "" };
  if ((m = z.match(/^第\s*(\d+)\s*[-~至到]\s*(\d+)\s*条$/))) return { e: "Rows " + m[1] + "–" + m[2], k: "unit", d: "" };
  if ((m = z.match(/^([+\-−]?[\d,]+)\s*(条|项|个|次)$/))) return { e: m[1] + (m[2] === "次" ? " times" : " items"), k: "unit", d: "" };
  if ((m = z.match(/^([+\-−]?[\d,]+)\s*台$/))) return { e: m[1] + " units", k: "unit", d: "Number of phones" };
  if ((m = z.match(/^([+\-−]?[\d,]+)\s*人$/))) return { e: m[1] + " people", k: "unit", d: "" };
  if ((m = z.match(/^已(选择|选中|选|勾选)\s*(\d+)\s*(项|条|个)?(数据|记录)?$/))) return { e: m[2] + " selected", k: "unit", d: "Rows you have ticked" };
  if ((m = z.match(/^(剩余|还剩)\s*(\d+)\s*(天|小时|分钟)$/))) return { e: m[2] + " " + ({ 天: "days", 小时: "hours", 分钟: "minutes" }[m[3]]) + " left", k: "status", d: "" };
  if ((m = z.match(/^(\d+)\s*(天|小时|分钟|秒|个月|年)前$/))) return { e: m[1] + " " + ({ 天: "days", 小时: "hours", 分钟: "minutes", 秒: "seconds", 个月: "months", 年: "years" }[m[2]]) + " ago", k: "unit", d: "" };
  if ((m = z.match(/^(\d+)\s*(天|小时|分钟|秒|个月|年|周)$/))) return { e: m[1] + " " + ({ 天: "days", 小时: "hours", 分钟: "minutes", 秒: "seconds", 个月: "months", 年: "years", 周: "weeks" }[m[2]]), k: "unit", d: "" };
  if ((m = z.match(/^(\d{4})年(\d{1,2})月(\d{1,2})日$/)) && +m[2] <= 12) return { e: +m[3] + " " + MON[+m[2]] + " " + m[1], k: "unit", d: "" };
  if ((m = z.match(/^(\d{4})年(\d{1,2})月$/)) && +m[2] <= 12) return { e: MON[+m[2]] + " " + m[1], k: "unit", d: "" };
  if ((m = z.match(/^(\d{1,2})月(\d{1,2})日$/)) && +m[1] <= 12) return { e: +m[2] + " " + MON[+m[1]], k: "unit", d: "" };
  if ((m = z.match(/^(\d{1,2})月$/)) && +m[1] >= 1 && +m[1] <= 12) return { e: MON[+m[1]], k: "unit", d: "" };
  if ((m = z.match(/^(\d[\d,]*(?:\.\d+)?)\s*(万|亿)(元|台|人|条)?$/))) { const w = wan(z)[0]; return { e: (m[3] === "元" ? "¥" : "") + numEn(w.n) + ({ 台: " units", 人: " people", 条: " records" }[m[3]] || ""), k: "unit", d: m[2] === "万" ? "万 = 10,000" : "亿 = 100 million (10 crore)" }; }
  if ((m = z.match(/^请(选择|输入)(.{1,14})$/)) && SEEDX()[m[2]]) return { e: (m[1] === "选择" ? "Select " : "Enter ") + lc(SEEDX()[m[2]].e.replace(/\s*\(.*\)$/, "")), k: "field", d: m[1] === "选择" ? "Drop-down: choose one value" : "Box to type in" };
  if ((m = z.match(/^([\d:]+|[^至]{1,8}日期|[^至]{1,8}时间)\s*(至|~)\s*([^至]{1,8}日期|[^至]{1,8}时间|[\d:]+)$/)) && (SEEDX()[m[1]] || /^[\d:]+$/.test(m[1])) && (SEEDX()[m[3]] || /^[\d:]+$/.test(m[3]))) return { e: (SEEDX()[m[1]] ? SEEDX()[m[1]].e : m[1]) + " to " + lc(SEEDX()[m[3]] ? SEEDX()[m[3]].e : m[3]), k: "field", d: "Pick the period" };
  return null;
}
const lc = (s) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
let SX = null;
export function SEEDX() { if (!SX) { SX = {}; MB_SEED.forEach((x) => { SX[normZ(x.z)] = x; }); } return SX; }
// exact match: the person's own words → HO's words → the seed → fixed shapes
export function lookup(z0, own, shared) {
  const z = normZ(z0); if (!z) return null;
  const a = (own && own[z]) || (shared && shared[z]); if (a) return Object.assign({ src: own && own[z] ? "mine" : "team" }, a);
  const s = SEEDX()[z]; if (s) return { src: "dict", e: s.e, k: s.k, d: s.d, r: s.r };
  const p = pattern(z); if (p) return { src: "rule", e: p.e, k: p.k, d: p.d, r: 0 };
  // label：value — 状态：已激活 → Status: Activated · 更新时间：2026-12-24 10:00 → Updated: 2026-12-24 10:00
  const word = (w) => (own && own[normZ(w)]) || (shared && shared[normZ(w)]) || SEEDX()[normZ(w)] || pattern(w), lv = String(z0).trim().match(/^([^：:]{1,14})[：:]\s*(\S[^\n]{0,60})$/);
  if (lv && hasZh(lv[1])) { const l = word(lv[1]), v = lv[2].trim(), g = l && (hasZh(v) ? word(v) : { e: v }); if (g) return { src: "dict", e: l.e + ": " + g.e, k: l.k || "text", d: [l.d, hasZh(v) && g.d ? g.e + ": " + g.d : ""].filter(Boolean).join(" · ").slice(0, 200), r: 0 }; }
  // several words side by side: 查看 编辑 → View · Edit
  const parts = String(z0).replace(/[|｜/、]/g, " ").trim().split(/\s+/).filter(Boolean);
  if (parts.length > 1 && parts.length <= 6 && hasZh(z)) { const L = parts.map((w) => (hasZh(w) ? (own && own[normZ(w)]) || (shared && shared[normZ(w)]) || SEEDX()[normZ(w)] || pattern(w) : { e: w, k: "", r: 0, d: "" })); if (L.every(Boolean)) return { src: "dict", e: L.map((x) => x.e).join(" · "), k: L[0].k || "text", d: L.filter((x) => x.d).map((x) => x.e + ": " + x.d).join(" · ").slice(0, 200), r: Math.max(...L.map((x) => +x.r || 0)) }; }
  return null;
}
// a quick word-by-word draft from the dictionary (shown until the AI answers); null when a word is unknown
export function draft(z0, own, shared) {
  const z = normZ(z0); if (!z || z.length > 16) return null;
  const G = SEEDX(), get = (w) => (own && own[w]) || (shared && shared[w]) || G[w]; const out = []; let i = 0;
  while (i < z.length) {
    let hit = null, n = 0; for (let l = Math.min(8, z.length - i); l >= 1; l--) { const w = z.slice(i, i + l), g = get(w); if (g && (l > 1 || "页条台".includes(w))) { hit = g; n = l; break; } }
    if (!hit) { const m = z.slice(i).match(/^[A-Za-z0-9 .,%+\-/&]+/); if (m) { out.push(m[0].trim()); i += m[0].length; continue; } return null; }
    out.push(hit.e.replace(/\s*\(.*?\)/g, "")); i += n;
  }
  const L = out.filter(Boolean); if (!L.length || L.length > 5) return null;
  return { e: L.map((x, k) => (k ? lc(x) : x)).join(" "), src: "draft" };
}
// dictionary entries whose Chinese appears inside a longer text — given to the AI so it uses vivo's own words
export function glossIn(text, own, shared, max) {
  const t = normZ(text), seen = {}, out = [], G = SEEDX();
  const push = (z, e) => { if (z.length >= 2 && !seen[z] && t.includes(z)) { seen[z] = 1; out.push([z, e]); } };
  Object.keys(own || {}).forEach((z) => push(z, own[z].e)); Object.keys(shared || {}).forEach((z) => push(z, shared[z].e)); Object.keys(G).forEach((z) => push(z, G[z].e));
  out.sort((a, b) => b[0].length - a[0].length);
  // drop short words that only appear inside a longer hit
  const keep = []; out.forEach((x) => { if (!keep.some((y) => y[0] !== x[0] && y[0].includes(x[0]) && t.split(x[0]).length <= t.split(y[0]).length)) keep.push(x); });
  return keep.slice(0, max || 60);
}
// are all numbers of the source still in the translation? (1,284 = 1284 · 3.5万 = 35,000 · dates may change shape)
export function numsKept(src, out) {
  const S = String(src).replace(/(\d),(?=\d{3})/g, "$1"), O = String(out).replace(/(\d)[,\s](?=\d{2,3}\b)/g, "$1"), miss = [];
  const W = wan(S); let S2 = S; W.forEach((w) => { S2 = S2.replace(w.t.replace(/,/g, ""), " "); const n = w.n, has = O.includes(String(n)) || new RegExp("\\b" + (n / 1e5) + "\\s*lakh", "i").test(O) || new RegExp("\\b" + (n / 1e7) + "\\s*crore", "i").test(O) || new RegExp("\\b" + (n / 1e6) + "\\s*(million|m\\b)", "i").test(O) || new RegExp("\\b" + (n / 1e3) + "\\s*(k\\b|thousand)", "i").test(O); if (!has) miss.push(w.t); });
  (S2.match(/\d+(?:\.\d+)?/g) || []).forEach((n) => { if (n.length === 1 && /[一二三四五六七八九十]/.test("")) return; const k = String(+n); if (!(O.includes(n) || O.includes(k) || (n.length <= 2 && +n >= 1 && +n <= 12 && new RegExp(MON[+n], "i").test(O)) || (+n <= 12 && new RegExp("\\b(" + ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"][+n] + ")\\b", "i").test(O)))) miss.push(n); });
  return miss;
}

// the on-device reader sometimes mistakes one stroke-heavy character: snap it to the only dictionary reading that fits (null when unsure)
let BYLEN = null;
// read → printed: pairs this reader really mixes up (small, bold or low-contrast text)
const LOOKS = new Set("驱驳 骇驳 臻驳 致驳 双驳 或驳 绞驳 填置 晋置 云置 琉拨 按拨 技拨 挨拨 拔拨 话调 户调 刘调 俯催 借催 层属 屋属 车属 甘属 质属 展属 必属 疹销 诊销 错销 刍销 雪零 霉零 寺零 村零 和零 等零 帅串 审串 号串 绾编 色码 卓明 旧明 纸细 寺细 渝输 迁选 迁择 捞批 测删 旦量 焦售 乱配 次查 好部 吾部 者部 履部 甲申 百日 营馨 艾馨 束馨 瘟温 探提 馨馨 加回 驭驳".split(" "));
export function snap(z0, conf, own, shared) {
  const z = normZ(z0), n = z.length; if (!z || n < 2 || n > 24 || !hasZh(z) || lookup(z, own, shared)) return null;
  if (!BYLEN) { BYLEN = {}; Object.keys(SEEDX()).forEach((w) => { (BYLEN[w.length] = BYLEN[w.length] || []).push(w); }); }
  const words = (l) => (BYLEN[l] || []).concat(Object.keys(own || {}).filter((w) => w.length === l), Object.keys(shared || {}).filter((w) => w.length === l));
  const diff = (a, b) => { let d = 0; for (let i = 0; i < a.length && d < 3; i++) if (a[i] !== b[i]) d++; return d; };
  const pre = { "请选择": 1, "请输入": 1 };
  // cover the whole text with dictionary words: E[i] = best ways to reach position i with the fewest wrong characters
  const E = Array.from({ length: n + 1 }, () => ({ e: 99, s: 99, L: [] })); E[0] = { e: 0, s: 0, L: [""] };
  for (let i = 0; i < n; i++) {
    if (E[i].e > 1) continue;
    const m = z.slice(i).match(/^[A-Za-z0-9 .%+\-\/&：，。！？（）]+/); const step = (j, w, d) => { const e = E[i].e + d, s = E[i].s + 1, T = E[j]; if (e > 1) return; const add = E[i].L.map((p) => p + w); if (e < T.e || (e === T.e && s < T.s)) E[j] = { e, s, L: add.slice(0, 6) }; else if (e === T.e && s === T.s) add.forEach((x) => { if (!T.L.includes(x) && T.L.length < 6) T.L.push(x); }); };
    if (m) step(i + m[0].length, m[0], 0);
    for (let l = Math.min(10, n - i); l >= 2; l--) { const p = z.slice(i, i + l); for (const w of words(l).concat(l === 3 ? Object.keys(pre) : [])) { const d = diff(p, w); if (d === 0) step(i + l, w, 0); else if (d === 1 && (l >= 3 || (conf != null && conf < 80 && n === 2))) step(i + l, w, 1); } }
  }
  const R = E[n]; let W = R.e === 1 ? R.L : [];
  const pair = (w) => { for (let i = 0; i < n; i++) if (w[i] !== z[i]) return LOOKS.has(z[i] + w[i]); return false; };
  if (W.length !== 1) { if (n === 2 && !W.length) W = words(2).filter((w) => diff(z, w) === 1); W = W.filter(pair); }   // several fit: only a known look-alike decides
  return W.length === 1 && W[0] !== z ? W[0] : null;
}
export const known = (z, own, shared) => { const x = normZ(z); if (lookup(x, own, shared)) return true; const d = x.length > 3 ? draft(x, own, shared) : null; return !!d; };
