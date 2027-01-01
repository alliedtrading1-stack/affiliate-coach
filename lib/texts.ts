/**
 * EVERY sentence an affiliate can read or hear from the agent is in this file (or typed by Mirza himself).
 * The AI only chooses an id; it never writes or speaks to her. Changing a word here changes VERSION, and nothing goes out until
 * Mirza has approved that version (setting TEXTS_APPROVED).
 * roman and en are what she reads. ur is the same sentence in Urdu script, for the voice on a call.
 */
import { FACTS, rs } from './facts.ts';

export const VERSION = 'v3';
export type Lang = 'roman' | 'en';
export type Text = { roman: string; en: string };
export type Spoken = Text & { ur: string };
/** `call` is the wording for the call where it cannot be the written one. */
export type Answer = Spoken & { q: string; about: string; call?: Text };

const B = FACTS.bonus;

/** The fixed answers, in the chat and on the call. `q` is the question, `about` tells the AI when the answer fits. */
export const ANSWERS = {
  commission: {
    q: 'Kitna commission milta hai?', about: 'how much commission or percentage she earns, the steps 10, 12, 15%',
    roman: 'Har delivered order par aap ko 10% milta hai. Ek mahine mein 10 orders deliver ho jayein to 12%, aur 25 par 15%. Barha hua rate us mahine ke sab delivered orders par lagta hai. Har mahine ki 1 tareekh se ginti dobara shuru hoti hai.',
    en: 'You earn 10% on every delivered order. With 10 delivered orders in a month it becomes 12%, and with 25 it becomes 15%. The higher rate counts for all your delivered orders that month. The count starts again on the 1st.',
    ur: 'ہر ڈیلیور ہونے والے آرڈر پر آپ کو دس فیصد ملتا ہے۔ ایک مہینے میں دس آرڈر ڈیلیور ہو جائیں تو بارہ فیصد، اور پچیس پر پندرہ فیصد۔ بڑھا ہوا ریٹ اس مہینے کے سب ڈیلیور ہونے والے آرڈرز پر لگتا ہے۔ ہر مہینے کی ایک تاریخ سے گنتی دوبارہ شروع ہوتی ہے۔',
  },
  base: {
    q: 'Commission kis price par hota hai?', about: 'which amount the commission is worked out on, whether delivery is included',
    roman: 'Commission kapron ki us price par hota hai jo buyer discount ke baad deti hai. Delivery charges is mein shamil nahi hote.',
    en: 'Commission is on what the buyer pays for the clothes after her discount. Delivery charges are not included.',
    ur: 'کمیشن کپڑوں کی اس پرائس پر ہوتا ہے جو بائر ڈسکاؤنٹ کے بعد دیتی ہے۔ ڈیلیوری چارجز اس میں شامل نہیں ہوتے۔',
  },
  counts: {
    q: 'Order kab count hota hai?', about: 'when an order counts, cancelled or refused or returned orders',
    roman: 'Order tab count hota hai jab parcel deliver ho jaye aur us ke paisay mil jayein. Cancel, wapas ya na liye gaye orders count nahi hote.',
    en: 'An order counts once it is delivered and paid for. Cancelled, returned or refused orders do not count.',
    ur: 'آرڈر تب کاؤنٹ ہوتا ہے جب پارسل ڈیلیور ہو جائے اور اس کے پیسے مل جائیں۔ کینسل، واپس یا نہ لیے گئے آرڈرز کاؤنٹ نہیں ہوتے۔',
  },
  payday: {
    q: 'Paisay kab milte hain?', about: 'when she is paid, the 14 days, the Rs 1,000 minimum',
    roman: `Order deliver hone ke ${FACTS.payableAfterDays} din baad aap ki kamai tayyar ho jati hai. Payment mahine mein ek dafa hoti hai, mahine ke shuru mein, jab kam se kam ${rs(FACTS.minPayoutRs)} ban jayein. Is se kam ho to agle mahine mein jud jati hai, kuch zaya nahi hota.`,
    en: `Your earnings are ready ${FACTS.payableAfterDays} days after an order is delivered. We pay once a month, early in the month, when you have at least ${rs(FACTS.minPayoutRs)}. Anything less carries over to the next month. Nothing is lost.`,
    ur: 'آرڈر ڈیلیور ہونے کے چودہ دن بعد آپ کی کمائی تیار ہو جاتی ہے۔ پیمنٹ مہینے میں ایک دفعہ ہوتی ہے، مہینے کے شروع میں، جب کم سے کم ایک ہزار روپے بن جائیں۔ اس سے کم ہو تو اگلے مہینے میں جڑ جاتی ہے، کچھ ضائع نہیں ہوتا۔',
  },
  payhow: {
    q: 'Paisay kaise milte hain?', about: 'how she is paid: JazzCash, Easypaisa, bank, abroad; where to put payment details',
    roman: 'Pakistan mein JazzCash, Easypaisa ya bank transfer se. Pakistan se bahar bank transfer hota hai, US dollars mein. Apni payment details sirf apne private page par likhein, chat ya call par kabhi na dein.',
    en: 'In Pakistan by JazzCash, Easypaisa or bank transfer. Outside Pakistan by bank transfer in US dollars. Add your payment details only on your private page, never in a chat or on a call.',
    ur: 'پاکستان میں جاز کیش، ایزی پیسہ یا بینک ٹرانسفر سے۔ پاکستان سے باہر بینک ٹرانسفر ہوتا ہے، یو ایس ڈالرز میں۔ اپنی پیمنٹ ڈیٹیلز صرف اپنے پرائیویٹ پیج پر لکھیں، چیٹ یا کال پر کبھی نہ دیں۔',
  },
  tax: {
    q: 'Kya tax katega?', about: 'tax on her earnings, in general (not her own exact tax)',
    roman: 'Jahan tax lagoo hota hai, woh payment karte waqt kat jata hai.',
    en: 'Where tax applies, it is deducted when your payment is processed.',
    ur: 'جہاں ٹیکس لاگو ہوتا ہے، وہ پیمنٹ کرتے وقت کٹ جاتا ہے۔',
  },
  followers: {
    q: 'Buyer ko mere code se kya milta hai?', about: 'what followers or buyers get with her code, how often it works, two pieces',
    roman: 'Aap ke code ya link se buyer ko poore store par {off}% off milta hai, har buyer ko ek dafa. Do pieces lene hon to ek hi order mein lein.',
    en: 'Your code or link gives the buyer {off}% off the whole store, once per buyer. If she wants two pieces, she should put both in one order.',
    ur: 'آپ کے کوڈ یا لنک سے بائر کو پورے اسٹور پر {off} فیصد آف ملتا ہے، ہر بائر کو ایک دفعہ۔ دو پیسز لینے ہوں تو ایک ہی آرڈر میں لیں۔',
  },
  share: {
    q: 'Code kis kis ko de sakti hoon?', about: 'whom she may give her code or link to',
    roman: 'Apna code aur link kisi ke saath bhi share kar sakti hain: family, dost, followers, sab.',
    en: 'You can share your code and link with anyone: family, friends, followers.',
    ur: 'اپنا کوڈ اور لنک کسی کے ساتھ بھی شیئر کر سکتی ہیں: فیملی، دوست، فالوورز، سب۔',
  },
  own_order: {
    q: 'Kya main apne liye order kar sakti hoon?', about: 'ordering for herself, using her own code',
    roman: 'Ji, aap khud bhi order kar sakti hain. Bas apne order par commission nahi milta.',
    en: 'Yes, you can order for yourself. Your own orders just earn no commission.',
    ur: 'جی، آپ خود بھی آرڈر کر سکتی ہیں۔ بس اپنے آرڈر پر کمیشن نہیں ملتا۔',
  },
  change_code: {
    q: 'Kya main apna code badal sakti hoon?', about: 'changing her code, a shorter code, choosing her own word for it (not a code that fails)',
    roman: 'Ji, aap ke private page par "Choose my own code" hai. Wahan 3 se 12 letters likhein, number khud lag jata hai. Do dafa badal sakti hain, aur purana code bhi chalta rehta hai.',
    en: 'Yes. Your private page has "Choose my own code". Type 3 to 12 letters there, and the number is added for you. You can change it twice, and your old code keeps working.',
    ur: 'جی، آپ کے پرائیویٹ پیج پر چوز مائی اون کوڈ ہے۔ وہاں تین سے بارہ لیٹرز لکھیں، نمبر خود لگ جاتا ہے۔ دو دفعہ بدل سکتی ہیں، اور پرانا کوڈ بھی چلتا رہتا ہے۔',
  },
  code_problem: {
    q: 'Code kaam nahi kar raha', about: 'her code or link does not work or gives no discount (first answer only; if it still fails, ask_owner)',
    roman: 'Code har buyer ke liye ek hi dafa chalta hai, aur doosre discount ke saath nahi lagta. Phir bhi masla ho to mujhe WhatsApp par likhein ke website par kya likha aa raha hai, main team se check karwati hoon.',
    en: 'The code works once per buyer, and not together with another discount. If it still fails, write to me on WhatsApp what the website says and I will have the team check it.',
    ur: 'کوڈ ہر بائر کے لیے ایک ہی دفعہ چلتا ہے، اور دوسرے ڈسکاؤنٹ کے ساتھ نہیں لگتا۔ پھر بھی مسئلہ ہو تو مجھے واٹس ایپ پر لکھیں کہ ویب سائٹ پر کیا لکھا آ رہا ہے، میں ٹیم سے چیک کرواتی ہوں۔',
  },
  delivery: {
    q: 'Delivery kitne ki aur kitne din mein?', about: 'delivery charges and delivery time for a buyer (not where one certain parcel is)',
    roman: `Delivery poore Pakistan mein ${rs(FACTS.deliveryRs)} hai. Parcel 7 se 10 working days mein pohanchta hai. Door ke ilaqon mein zyada din lag sakte hain.`,
    en: `Delivery is ${rs(FACTS.deliveryRs)} anywhere in Pakistan. The parcel takes 7 to 10 working days. Remote areas can take longer.`,
    ur: 'ڈیلیوری پورے پاکستان میں تین سو پچاس روپے ہے۔ پارسل سات سے دس ورکنگ ڈیز میں پہنچتا ہے۔ دور کے علاقوں میں زیادہ دن لگ سکتے ہیں۔',
  },
  cod: {
    q: 'Cash on delivery hai?', about: 'cash on delivery, opening the parcel before paying',
    roman: 'Ji, poore Pakistan mein cash on delivery hai. Buyer parcel khol kar check kare, phir paisay de.',
    en: 'Yes, cash on delivery works all over Pakistan. The buyer can open the parcel and check it before paying.',
    ur: 'جی، پورے پاکستان میں کیش آن ڈیلیوری ہے۔ بائر پارسل کھول کر چیک کرے، پھر پیسے دے۔',
  },
  returns: {
    q: 'Wapsi ya exchange ho sakta hai?', about: 'return, exchange, refund, damaged or wrong piece for a buyer',
    roman: `Code wala order discount wala order hota hai, is liye wapas ya exchange nahi hota. Agar piece kharab ya ghalat aaye to buyer 48 ghantay ke andar order number aur photos ${FACTS.email} par bheje.`,
    en: `An order with your code is a discounted order, so it can't be returned or exchanged. If a piece arrives damaged or wrong, the buyer should email the order number and photos to ${FACTS.email} within 48 hours.`,
    call: {
      roman: 'Code wala order discount wala order hota hai, is liye wapas ya exchange nahi hota. Agar piece kharab ya ghalat aaye to buyer 48 ghantay ke andar order number aur photos Posheri ki email par bheje. Email address main WhatsApp par likh deti hoon.',
      en: "An order with your code is a discounted order, so it can't be returned or exchanged. If a piece arrives damaged or wrong, the buyer should email the order number and photos to Posheri within 48 hours. I will write you the email address on WhatsApp.",
    },
    ur: 'کوڈ والا آرڈر ڈسکاؤنٹ والا آرڈر ہوتا ہے، اس لیے واپس یا ایکسچینج نہیں ہوتا۔ اگر پیس خراب یا غلط آئے تو بائر اڑتالیس گھنٹے کے اندر آرڈر نمبر اور فوٹوز پَوشَری کی ای میل پر بھیجے۔ ای میل ایڈریس میں واٹس ایپ پر لکھ دیتی ہوں۔',
  },
  size: {
    q: 'Buyer size kaise dekhe?', about: 'which size to take, size chart',
    roman: 'Size chart piece ke page par hota hai. Buyer se kahein ke order se pehle apna size wahan mila le, kyun ke code wala order wapas nahi hota. Chart na mile to mujhe WhatsApp par piece ka naam likh dein.',
    en: "The size chart is on the piece's page. Ask the buyer to check her size there before she orders, because orders with your code can't be returned. If you can't find a chart, send me the name of the piece on WhatsApp.",
    ur: 'سائز چارٹ پیس کے پیج پر ہوتا ہے۔ بائر سے کہیں کہ آرڈر سے پہلے اپنا سائز وہاں ملا لے، کیونکہ کوڈ والا آرڈر واپس نہیں ہوتا۔ چارٹ نہ ملے تو مجھے واٹس ایپ پر پیس کا نام لکھ دیں۔',
  },
  price_caption: {
    q: 'Caption mein price likh sakti hoon?', about: 'writing the price in a caption or in public',
    roman: 'Caption mein price na likhein. Caption ke aakhir mein likhein: Comment LINK. Jo poochay, usay DM mein price aur apna link bhejein.',
    en: "Please don't write the price in your caption. End it with: Comment LINK. When someone asks, send her the price and your link in a DM.",
    ur: 'کیپشن میں پرائس نہ لکھیں۔ کیپشن کے آخر میں لکھیں: کمنٹ لنک۔ جو پوچھے، اسے ڈی ایم میں پرائس اور اپنا لنک بھیجیں۔',
  },
  link_where: {
    q: 'Mera link kahan hai?', about: 'where to find or how to make her link, without naming a piece',
    roman: 'Aap ke private page par har piece ke neeche "Copy link" hai. Us mein aap ka code aur {off}% off pehle se laga hota hai.',
    en: 'On your private page every piece has "Copy link" under it. Your code and the {off}% off are already in it.',
    ur: 'آپ کے پرائیویٹ پیج پر ہر پیس کے نیچے کاپی لنک ہے۔ اس میں آپ کا کوڈ اور {off} فیصد آف پہلے سے لگا ہوتا ہے۔',
  },
  page_where: {
    q: 'Mera private page kahan hai?', about: 'where her private earnings page is',
    roman: 'Aap ke private page ka link aap ki Instagram chat mein hai, us message mein jis mein aap ka code aaya tha. Wahan aap ki kamai, orders aur links hain.',
    en: 'The link to your private page is in your Instagram chat with us, in the message that brought your code. Your earnings, orders and links are there.',
    ur: 'آپ کے پرائیویٹ پیج کا لنک آپ کی انسٹاگرام چیٹ میں ہے، اس میسج میں جس میں آپ کا کوڈ آیا تھا۔ وہاں آپ کی کمائی، آرڈرز اور لنکس ہیں۔',
  },
  what_post: {
    q: 'Main kya post karun?', about: 'what to post, how to make the video, caption ideas',
    roman: '1. Piece pehan kar dikhayein, apna qad aur size batayein.\n2. Baithein, chalein, ghoomein, aur batayein ke kapra kaisa lagta hai.\n3. Caption ke aakhir mein likhein: Comment LINK.',
    en: '1. Wear the piece, and say your height and size.\n2. Sit, walk and turn, and say how the fabric feels.\n3. End your caption with: Comment LINK.',
    ur: 'پیس پہن کر دکھائیں، اپنا قد اور سائز بتائیں۔ بیٹھیں، چلیں، گھومیں، اور بتائیں کہ کپڑا کیسا لگتا ہے۔ کیپشن کے آخر میں لکھیں: کمنٹ لنک۔',
  },
  first_sale: {
    q: 'Pehli sale kaise laun?', about: 'how to get a first sale, nobody buys, how to sell more',
    roman: 'Un das logon se shuru karein jo aap ko jaante hain: cousin, dost, class fellow. Har ek ko alag voice note bhejein aur bata dein ke aap ko commission milta hai. Size poochein, phir apna link bhejein.',
    en: 'Start with ten people who know you: a cousin, a friend, a classmate. Send each one her own voice note and tell her you earn a commission. Ask her size, then send your link.',
    ur: 'ان دس لوگوں سے شروع کریں جو آپ کو جانتے ہیں: کزن، دوست، کلاس فیلو۔ ہر ایک کو الگ وائس نوٹ بھیجیں اور بتا دیں کہ آپ کو کمیشن ملتا ہے۔ سائز پوچھیں، پھر اپنا لنک بھیجیں۔',
  },
  disclose: {
    q: 'Kya batana zaroori hai ke piece gift tha?', about: 'saying openly that the piece was a gift or that she earns commission',
    roman: 'Ji, saaf bata dein ke piece Posheri ne gift kiya hai aur aap ko har order par commission milta hai. Ek chhoti si line kaafi hai.',
    en: 'Yes. Say clearly that Posheri gifted you the piece and that you earn a commission on orders. One short line is enough.',
    ur: 'جی، صاف بتا دیں کہ پیس پَوشَری نے گفٹ کیا ہے اور آپ کو ہر آرڈر پر کمیشن ملتا ہے۔ ایک چھوٹی سی لائن کافی ہے۔',
  },
  bonus: {
    q: 'January bonus kya hai?', about: 'the January bonus or contest: Rs 500, Rs 1,000, best seller',
    roman: `January bonus: pehli sale par ${rs(B.firstRs)}, teen sales par ${rs(B.thirdRs)} aur. Sab se zyada sales wali ko website se ek piece, ${rs(B.bestRs)} tak. 1 se 31 January ke woh orders count hote hain jo 21 February tak deliver ho jayein. Bonus agli monthly payment ke saath milta hai.`,
    en: `January bonus: ${rs(B.firstRs)} for your first sale and ${rs(B.thirdRs)} more at three sales. The best seller gets one piece from the website, up to ${rs(B.bestRs)}. Orders placed from 1 to 31 January count if they are delivered by 21 February. The bonus comes with your next monthly payment.`,
    ur: 'جنوری بونس: پہلی سیل پر پانچ سو روپے، تین سیلز پر ایک ہزار روپے اور۔ سب سے زیادہ سیلز والی کو ویب سائٹ سے ایک پیس، بارہ ہزار روپے تک۔ ایک سے اکتیس جنوری کے وہ آرڈرز کاؤنٹ ہوتے ہیں جو اکیس فروری تک ڈیلیور ہو جائیں۔ بونس اگلی منتھلی پیمنٹ کے ساتھ ملتا ہے۔',
  },
  /** WhatsApp treats prize draws as gaming, which businesses may not message about in Pakistan: point to the guide, say nothing else. */
  draw: {
    q: 'Lucky draw kab hai?', about: 'the lucky draw, raffle or prize draw',
    roman: 'Is ki tafseel aap ki guide mein hai.',
    en: 'You will find the details in your guide.',
    ur: 'اس کی تفصیل آپ کی گائیڈ میں ہے۔',
  },
} satisfies Record<string, Answer>;
export type AnswerId = keyof typeof ANSWERS;
/** Said on a call, and also written in her chat, because nobody can note down an email address by ear. */
export const ALSO_WRITTEN: AnswerId[] = ['returns'];

/** Messages only the agent sends. {x} is filled from the shop's own data. */
export const FLOW = {
  hold: {
    roman: 'Main team se pooch kar aap ko yahin batati hoon 💕',
    en: "Let me check with the team. I'll answer you right here 💕",
  },
  hold_rest: {
    roman: 'Baqi baat main team se pooch kar yahin batati hoon 💕',
    en: "Let me check the rest with the team. I'll answer you right here 💕",
  },
  greet: { roman: 'Walaikum assalam {name}! 💕 Kis cheez mein madad karun?', en: 'Hi {name}! 💕 How can I help?' },
  please_type: {
    roman: 'Main tasveer ya video nahi khol sakti. Please likh kar bhej dein 💕',
    en: "I can't open photos or videos. Please write it to me 💕",
  },
  voice_unclear: {
    roman: 'Aap ka voice note mujhe theek se samajh nahi aaya. Please likh kar bhej dein 💕',
    en: "I couldn't make out your voice note. Please write it to me 💕",
  },
  still_waiting: {
    roman: 'Aap ka sawal mujhe yaad hai. Jawab aate hi yahin bhejti hoon 💕',
    en: "I haven't forgotten your question. I'll send the answer here as soon as I have it 💕",
  },
  welcome: {
    roman: 'Khush aamdeed {name}! 💕 Main Posheri affiliates ki automatic assistant hoon. Yahan aap ko milega:\n• Pehle hafte roz ek chhota kaam\n• Har Monday ek post jis se seekhein, aur hafte ka ek kaam{call}\n• Aap ke code se order aaye to us ki khabar\n• Kisi bhi piece ka aap ka link: bas naam likh dein\n• Sawalon ke jawab. Jo mujhe na pata ho, team se pooch kar batati hoon\n\nMessages band karne hon to STOP likh dein.',
    en: "Welcome {name}! 💕 I'm Posheri's automatic assistant for affiliates. Here you get:\n• One small task a day in your first week\n• Every Monday, one post to learn from and one task for the week{call}\n• News when an order comes in with your code\n• Your link for any piece: just send its name\n• Answers to your questions. If I don't know, I ask the team\n\nTo stop these messages, write STOP.",
  },
  welcome_call: { roman: '\n• Hafte mein ek dafa mujh se 5 minute ki call, jab aap ko waqt ho', en: '\n• A 5-minute call with me once a week, whenever it suits you' },
  ask_name: { roman: 'Aur main aap ko kis naam se bulaun?', en: 'And what name shall I call you?' },
  name_saved: { roman: 'Shukriya {name}! 💕', en: 'Thank you {name}! 💕' },
  stopped: {
    roman: 'Theek hai, ab yahan se messages nahi aayenge. Dobara shuru karne hon to START likh dein. Aap ka code pehle ki tarah chalta rahega.',
    en: "Okay, you won't get messages here any more. To start again, write START. Your code keeps working as before.",
  },
  started: { roman: 'Shukriya, messages dobara shuru ho gaye 💕', en: 'Thank you, your messages are on again 💕' },
  no_details_here: {
    roman: 'Account ya card number yahan na bhejein. Apni payment details sirf apne private page par likhein. Woh number main ne save nahi kiya.',
    en: "Please don't send account or card numbers here. Add your payment details only on your private page. I did not save that number.",
  },
  own_rate: {
    roman: 'Aap ka apna khaas rate hai: har delivered order par {pct}%, har mahine.',
    en: 'You have your own special rate: {pct}% on every delivered order, every month.',
    ur: 'آپ کا اپنا خاص ریٹ ہے: ہر ڈیلیور ہونے والے آرڈر پر {pct} فیصد، ہر مہینے۔',
  },
  link: {
    roman: '{piece}\nPrice {price}, aap ke link se {net}\nSizes: {sizes}\nEk sale par aap ko {earn} milte hain\n{link}',
    en: '{piece}\nPrice {price}, with your link {net}\nSizes: {sizes}\nOne sale pays you {earn}\n{link}',
  },
  link_sold_out: { roman: '{piece} is waqt stock mein nahi hai. Koi aur naam likh dein.', en: '{piece} is out of stock right now. Send me another name.' },
  link_which: { roman: 'Kaunsa piece? Yeh milte hain: {list}', en: 'Which piece? These match: {list}' },
  numbers: {
    roman: 'Is mahine: {delivered} order deliver hue, {pending} raaste mein. Is mahine ki kamai: {earned}. Aap ka rate: {pct}%.',
    en: 'This month: {delivered} orders delivered, {pending} on the way. Earned this month: {earned}. Your rate: {pct}%.',
  },
  numbers_none: {
    roman: 'Abhi aap ke code se koi order nahi aaya. Pehla order aate hi main yahan bata doon gi.',
    en: "No order has come in with your code yet. I'll tell you here as soon as the first one does.",
  },
  call_link: {
    roman: 'Is link se mujh se baat ho jaye gi, jab aap ko waqt ho: {link}',
    en: 'With this link you can talk to me whenever you have time: {link}',
  },
} satisfies Record<string, Text | Spoken>;

/**
 * THE WEEKLY CALL. She opens her link and talks to the agent, one to one, about five minutes.
 * The agent can say nothing but these lines and the fixed answers above. When it does not understand, it asks again; what no answer
 * covers goes to Mirza.
 */
export const CALL = {
  open: {
    roman: 'Assalam o alaikum {name}! Main Posheri ki automatic assistant hoon. Aap ki baat likhi jati hai, taake Posheri ki team dekh sake.',
    en: "Hi {name}! I'm Posheri's automatic assistant. What you say is written down, so that the Posheri team can read it.",
    ur: 'السلام علیکم {name}! میں پَوشَری کی آٹومیٹک اسسٹنٹ ہوں۔ آپ کی بات لکھی جاتی ہے، تاکہ پَوشَری کی ٹیم دیکھ سکے۔',
  },
  ready: { roman: 'Kya abhi paanch minute baat kar sakti hain?', en: 'Do you have five minutes to talk now?', ur: 'کیا ابھی پانچ منٹ بات کر سکتی ہیں؟' },
  later: {
    roman: 'Koi baat nahi. Jab waqt ho, WhatsApp par isi link se dobara aa jayein. Allah Hafiz!',
    en: 'No problem. Come back with the same link on WhatsApp when you have time. Bye!',
    ur: 'کوئی بات نہیں۔ جب وقت ہو، واٹس ایپ پر اِسی لنک سے دوبارہ آ جائیں۔ اللہ حافظ!',
  },
  back: { roman: 'Assalam o alaikum {name}! Wapas aane ka shukriya.', en: 'Hi {name}! Thank you for coming back.', ur: 'السلام علیکم {name}! واپس آنے کا شکریہ۔' },
  numbers_none: { roman: 'Abhi aap ke code se koi order nahi aaya.', en: 'No order has come in with your code yet.', ur: 'ابھی آپ کے کوڈ سے کوئی آرڈر نہیں آیا۔' },
  numbers: {
    roman: 'Is mahine deliver hone wale orders: {delivered}. Raaste mein: {pending}. Is mahine ki kamai: {earned}.',
    en: 'Orders delivered this month: {delivered}. On the way: {pending}. Earned this month: {earned}.',
    ur: 'اس مہینے ڈیلیور ہونے والے آرڈرز: {delivered}۔ راستے میں: {pending}۔ اس مہینے کی کمائی: {earned}۔',
  },
  waiting_ask: { roman: 'Kya aap ne das jaanne walon ke naam likh liye hain?', en: 'Have you written down ten people who know you?', ur: 'کیا آپ نے دس جاننے والوں کے نام لکھ لیے ہیں؟' },
  waiting_yes: { roman: 'Bohat acha! Ab har ek ko alag voice note bhejein.', en: 'Very good! Now send each one her own voice note.', ur: 'بہت اچھا! اب ہر ایک کو الگ وائس نوٹ بھیجیں۔' },
  waiting_no: {
    roman: 'Aaj hi likh lein: cousin, dost, class fellow, ammi ki saheli. Phir har ek ko alag voice note bhejein.',
    en: "Write them down today: a cousin, a friend, a classmate, your mother's friend. Then send each one her own voice note.",
    ur: 'آج ہی لکھ لیں: کزن، دوست، کلاس فیلو، امی کی سہیلی۔ پھر ہر ایک کو الگ وائس نوٹ بھیجیں۔',
  },
  parcel_ask: { roman: 'Aap ka parcel pohanch gaya hai. Kya video ban gayi?', en: 'Your parcel has arrived. Is your video ready?', ur: 'آپ کا پارسل پہنچ گیا ہے۔ کیا ویڈیو بن گئی؟' },
  parcel_yes: { roman: 'Zabardast! Caption ke aakhir mein likhein: Comment LINK.', en: 'Great! End your caption with: Comment LINK.', ur: 'زبردست! کیپشن کے آخر میں لکھیں: کمنٹ لنک۔' },
  parcel_no: {
    roman: 'Koi baat nahi, is hafte bana lein. Piece pehan kar dikhayein, aur apna qad aur size batayein.',
    en: 'No problem, make it this week. Wear the piece, and say your height and size.',
    ur: 'کوئی بات نہیں، اس ہفتے بنا لیں۔ پیس پہن کر دکھائیں، اور اپنا قد اور سائز بتائیں۔',
  },
  post_ask: {
    roman: 'Aap ki post par jin logon ne tareef ki, kya aap ne unhein apna link bheja?',
    en: 'Did you send your link to the people who praised your post?',
    ur: 'آپ کی پوسٹ پر جن لوگوں نے تعریف کی، کیا آپ نے انہیں اپنا لنک بھیجا؟',
  },
  post_yes: {
    roman: 'Bohat acha! Jis ne abhi order nahi kiya, us se is hafte dobara poochein.',
    en: 'Very good! Ask those who have not ordered yet again this week.',
    ur: 'بہت اچھا! جس نے ابھی آرڈر نہیں کیا، اس سے اس ہفتے دوبارہ پوچھیں۔',
  },
  post_no: {
    roman: 'Aaj hi bhej dein. Unhein likhein: pasand aaya to apna size batao, main link bhejti hoon.',
    en: 'Send it today. Write to them: if you like it, tell me your size and I will send you the link.',
    ur: 'آج ہی بھیج دیں۔ انہیں لکھیں: پسند آیا تو اپنا سائز بتاؤ، میں لنک بھیجتی ہوں۔',
  },
  sold_ask: {
    roman: 'Jis ne aap ke code se order kiya, kya aap ne us se photo aur review manga?',
    en: 'Did you ask the one who ordered with your code for a photo and a review?',
    ur: 'جس نے آپ کے کوڈ سے آرڈر کیا، کیا آپ نے اس سے فوٹو اور ریویو مانگا؟',
  },
  sold_yes: { roman: 'Zabardast! Ab us se poochein: yeh aur kis ko pasand aaye ga?', en: 'Great! Now ask her: who else would like this?', ur: 'زبردست! اب اس سے پوچھیں: یہ اور کس کو پسند آئے گا؟' },
  sold_no: {
    roman: 'Parcel milte hi mangein: ek photo, aur website par sacha review.',
    en: 'Ask as soon as her parcel arrives: one photo, and an honest review on the website.',
    ur: 'پارسل ملتے ہی مانگیں: ایک فوٹو، اور ویب سائٹ پر سچا ریویو۔',
  },
  post_of_week: {
    roman: 'Is hafte ki post {who} ki hai. Kya acha hai: {good}. Yeh bhi shamil karein: {add}. Link aap ke WhatsApp par hai.',
    en: "This week's post is by {who}. What works: {good}. Add this too: {add}. The link is on your WhatsApp.",
    ur: 'اس ہفتے کی پوسٹ {who} کی ہے۔ کیا اچھا ہے: {good}۔ یہ بھی شامل کریں: {add}۔ لنک آپ کے واٹس ایپ پر ہے۔',
  },
  post_is_yours: { roman: 'Mubarak ho, is hafte ki post aap ki hai!', en: "Congratulations, this week's post is yours!", ur: 'مبارک ہو، اس ہفتے کی پوسٹ آپ کی ہے!' },
  task: { roman: 'Is hafte ka kaam: {task}. Kar lein gi?', en: "This week's task: {task}. Will you do it?", ur: 'اس ہفتے کا کام: {task}۔ کر لیں گی؟' },
  task_written: { roman: 'Is hafte ka kaam aap ke WhatsApp par likha hai. Kar lein gi?', en: "This week's task is written on your WhatsApp. Will you do it?", ur: 'اس ہفتے کا کام آپ کے واٹس ایپ پر لکھا ہے۔ کر لیں گی؟' },
  task_yes: { roman: 'Zabardast!', en: 'Well done!', ur: 'زبردست!' },
  task_no: { roman: 'Koi baat nahi, jitna ho sake utna karein.', en: 'No problem, do as much as you can.', ur: 'کوئی بات نہیں، جتنا ہو سکے اتنا کریں۔' },
  /** Only once the lawyers have looked (DRAW_APPROVED), and never on a call that runs over WhatsApp itself. */
  draw_told: {
    roman: `Aur lucky draw: jis ki kam se kam ek sale ho, us ka naam draw mein aata hai. Ek naam ko website se ek piece milta hai, ${rs(FACTS.drawRs)} tak. Draw 22 February ke hafte mein hai.`,
    en: `And the lucky draw: everyone with at least one sale goes into the draw. One name wins a piece from the website, up to ${rs(FACTS.drawRs)}. The draw is in the week of 22 February.`,
    ur: 'اور لکی ڈرا: جس کی کم سے کم ایک سیل ہو، اس کا نام ڈرا میں آتا ہے۔ ایک نام کو ویب سائٹ سے ایک پیس ملتا ہے، سات ہزار روپے تک۔ ڈرا بائیس فروری کے ہفتے میں ہے۔',
  },
  your_turn: { roman: 'Ab aap poochein. Koi sawal hai?', en: 'Now it is your turn. Do you have a question?', ur: 'اب آپ پوچھیں۔ کوئی سوال ہے؟' },
  go_on: { roman: 'Ji, poochein.', en: 'Yes, please ask.', ur: 'جی، پوچھیں۔' },
  more: { roman: 'Aur kuch?', en: 'Anything else?', ur: 'اور کچھ؟' },
  hold: { roman: 'Yeh main team se pooch kar aap ko WhatsApp par batati hoon.', en: 'I will ask the team about that and tell you on WhatsApp.', ur: 'یہ میں ٹیم سے پوچھ کر آپ کو واٹس ایپ پر بتاتی ہوں۔' },
  link_sent: { roman: 'Aap ka link main WhatsApp par bhej rahi hoon.', en: 'I am sending your link on WhatsApp.', ur: 'آپ کا لنک میں واٹس ایپ پر بھیج رہی ہوں۔' },
  link_unknown: {
    roman: 'Piece ka naam WhatsApp par likh dein, main wahin link bhej deti hoon.',
    en: 'Please write the name of the piece on WhatsApp, and I will send the link there.',
    ur: 'پیس کا نام واٹس ایپ پر لکھ دیں، میں وہیں لنک بھیج دیتی ہوں۔',
  },
  who: {
    roman: 'Main insaan nahi, Posheri ki automatic assistant hoon. Jo mujhe na pata ho, woh Posheri ki team se pooch kar WhatsApp par batati hoon.',
    en: "I'm not a person, I'm Posheri's automatic assistant. What I don't know, I ask the Posheri team and tell you on WhatsApp.",
    ur: 'میں انسان نہیں، پَوشَری کی آٹومیٹک اسسٹنٹ ہوں۔ جو مجھے نہ پتا ہو، وہ پَوشَری کی ٹیم سے پوچھ کر واٹس ایپ پر بتاتی ہوں۔',
  },
  no_details: {
    roman: 'Account ya card number mujhe na batayein. Payment details sirf apne private page par likhein.',
    en: "Please don't tell me account or card numbers. Add your payment details only on your private page.",
    ur: 'اکاؤنٹ یا کارڈ نمبر مجھے نہ بتائیں۔ پیمنٹ ڈیٹیلز صرف اپنے پرائیویٹ پیج پر لکھیں۔',
  },
  unclear: { roman: 'Maaf kijiye, samajh nahi aayi. Dobara bata dein?', en: "Sorry, I didn't get that. Could you say it again?", ur: 'معاف کیجیے، سمجھ نہیں آئی۔ دوبارہ بتا دیں؟' },
  silence: { roman: 'Kya aap ko meri awaaz aa rahi hai?', en: 'Can you hear me?', ur: 'کیا آپ کو میری آواز آ رہی ہے؟' },
  silence_end: {
    roman: 'Lagta hai awaaz nahi aa rahi. Isi link se dobara aa jayein. Allah Hafiz!',
    en: "It seems I can't hear you. Please come back with the same link. Bye!",
    ur: 'لگتا ہے آواز نہیں آ رہی۔ اِسی لنک سے دوبارہ آ جائیں۔ اللہ حافظ!',
  },
  thinking: { roman: 'Ji, dekhti hoon.', en: 'Let me see.', ur: 'جی، دیکھتی ہوں۔' },
  time_up: {
    roman: 'Hamara waqt poora ho gaya. Baqi baat WhatsApp par likh dein. Allah Hafiz!',
    en: 'Our time is up. Please write the rest on WhatsApp. Bye!',
    ur: 'ہمارا وقت پورا ہو گیا۔ باقی بات واٹس ایپ پر لکھ دیں۔ اللہ حافظ!',
  },
  close: { roman: 'Bohat shukriya {name}! Agle hafte phir baat karein ge. Allah Hafiz!', en: 'Thank you {name}! We will talk again next week. Bye!', ur: 'بہت شکریہ {name}! اگلے ہفتے پھر بات کریں گے۔ اللہ حافظ!' },
} satisfies Record<string, Spoken>;
export type CallLine = keyof typeof CALL;

/** What stands on the page her call link opens. */
export const PAGE = {
  title: { roman: 'Posheri se 5 minute ki baat', en: '5 minutes with Posheri' },
  hello: { roman: 'Salam {name}!', en: 'Hi {name}!' },
  about: {
    roman: 'Aap Posheri ki automatic assistant se baat karein gi: aap ke orders, is hafte ka kaam, aur aap ke sawal. Aap ki awaaz save nahi hoti, sirf baat likhi jati hai.',
    en: "You will talk to Posheri's automatic assistant: your orders, this week's task and your questions. Your voice is not kept. Only the words are written down.",
  },
  start: { roman: 'Baat shuru karein', en: 'Start talking' },
  mic: { roman: 'Phone poochay to microphone ki ijazat dein.', en: 'If your phone asks, allow the microphone.' },
  connecting: { roman: 'Call mil rahi hai…', en: 'Connecting…' },
  live: { roman: 'Baat ho rahi hai. Aaram se bolein.', en: 'We are talking. Take your time.' },
  end: { roman: 'Call khatam karein', en: 'End the call' },
  done: { roman: 'Shukriya! Ab yeh page band kar dein. Koi aur baat ho to WhatsApp par likh dein.', en: 'Thank you! You can close this page now. If there is anything else, write to me on WhatsApp.' },
  no_mic: {
    roman: 'Microphone band hai. Phone ki settings mein is page ko microphone ki ijazat dein, phir dobara dabayein. Ya WhatsApp par likh dein.',
    en: 'The microphone is off. Allow it for this page in your phone settings, then press again. Or write to me on WhatsApp.',
  },
  failed: { roman: 'Call nahi mil saki. Thori der baad dobara dabayein, ya WhatsApp par likh dein.', en: 'The call did not connect. Press again in a little while, or write to me on WhatsApp.' },
  closed: { roman: 'Yeh link ab nahi chalta. WhatsApp par CALL likhein, main naya link bhej deti hoon.', en: 'This link no longer works. Write CALL on WhatsApp and I will send you a new one.' },
} satisfies Record<string, Text>;

/** Said to anyone who has not joined with her own invite. Both languages, because we do not know hers. */
export const UNKNOWN_SENDER = 'Yeh number sirf Posheri affiliates ke liye hai. Affiliate hain to apni Instagram chat wala link kholein. Order ke liye Instagram par @posheri.official ko message karein.\n\nThis number is only for Posheri affiliates. If you are one, open the link in your Instagram chat. For orders, message @posheri.official on Instagram.';
export const ASK_LANG = 'Assalam o alaikum! Aap kis zaban mein baat karna chahengi?\nWhich language do you prefer?';

/** The invite for her Instagram chat, and the words already typed for her when she opens the link (her opt-in). */
export const INVITE = {
  roman: 'Salam {name}! 💕 January mein pehli sale par ' + rs(B.firstRs) + ' bonus hai, aur teen sales par ' + rs(B.thirdRs) + ' aur. Posheri Assistant ab WhatsApp par aap ke saath hai: roz ek chhota kaam, aap ke links, order ki khabar aur har sawal ka jawab. Yeh link sirf aap ka hai, kholein aur Send dabayein: {link}',
  en: 'Hi {name}! 💕 In January your first sale earns a ' + rs(B.firstRs) + ' bonus, and three sales earn ' + rs(B.thirdRs) + ' more. The Posheri Assistant is now with you on WhatsApp: one small task a day, your links, order news and an answer to every question. This link is only yours. Open it and press Send: {link}',
} satisfies Text;
export const JOIN_WORDS = 'JOIN {key}: Yes, send me Posheri affiliate tasks, tips and order news here on WhatsApp.';

/**
 * Messages outside WhatsApp's 24-hour window need a form Meta has approved. {{1}} etc. are filled in; they may not hold line breaks.
 * Each exists in Roman Urdu and English.
 */
export const TEMPLATES = {
  monday: {
    category: 'MARKETING',
    roman: 'Salam {{1}}! Is hafte ki post {{2}} ki hai: {{3}}\n\nKya acha hai: {{4}}.\nYeh bhi shamil karein: {{5}}.\n\nAap ka hisaab: {{6}}.\n{{7}}\nIs hafte ka kaam: {{8}}.\n\nKisi piece ka link chahiye to naam likh dein. Band karne ke liye STOP.',
    en: 'Hi {{1}}! This week\'s post is by {{2}}: {{3}}\n\nWhat works: {{4}}.\nAdd this too: {{5}}.\n\nYour numbers: {{6}}.\n{{7}}\nThis week\'s task: {{8}}.\n\nNeed the link for a piece? Send me its name. To stop, write STOP.',
  },
  /** The same message once the calls are on. */
  monday_call: {
    category: 'MARKETING',
    roman: 'Salam {{1}}! Is hafte ki post {{2}} ki hai: {{3}}\n\nKya acha hai: {{4}}.\nYeh bhi shamil karein: {{5}}.\n\nAap ka hisaab: {{6}}.\n{{7}}\nIs hafte ka kaam: {{8}}.\n\nIs hafte ki 5 minute ki call, jab aap ko waqt ho: {{9}}\n\nKisi piece ka link chahiye to naam likh dein. Band karne ke liye STOP.',
    en: 'Hi {{1}}! This week\'s post is by {{2}}: {{3}}\n\nWhat works: {{4}}.\nAdd this too: {{5}}.\n\nYour numbers: {{6}}.\n{{7}}\nThis week\'s task: {{8}}.\n\nOur 5-minute call this week, whenever it suits you: {{9}}\n\nNeed the link for a piece? Send me its name. To stop, write STOP.',
  },
  call: {
    category: 'MARKETING',
    roman: 'Salam {{1}}! Is hafte ki 5 minute ki call abhi baqi hai. Jab waqt ho, yeh link kholein: {{2}} . Aap ke sawalon ke jawab bhi wahin mil jayein ge.',
    en: 'Hi {{1}}! Our 5-minute call for this week is still open. Open this link when you have time: {{2}} . I can answer your questions there, too.',
  },
  parcel: {
    category: 'UTILITY',
    roman: 'Salam {{1}}! Aap ka parcel pohanch gaya: {{2}}. Post karte waqt piece pehan kar dikhayein, apna qad aur size batayein, aur caption ke aakhir mein likhein: Comment LINK. Aap ka link: {{3}} . Koi sawal ho to yahin likhein.',
    en: 'Hi {{1}}! Your parcel has arrived: {{2}}. In your post, wear the piece, say your height and size, and end the caption with: Comment LINK. Your link: {{3}} . Any question, just write here.',
  },
  order_new: {
    category: 'UTILITY',
    roman: 'Mubarak ho {{1}}! Aap ke code se order {{2}} aaya hai. Deliver hone par aap ko {{3}} milenge. Deliver hote hi yahin bata doon gi.',
    en: 'Congratulations {{1}}! Order {{2}} came in with your code. When it is delivered you earn {{3}}. I will tell you here as soon as it is.',
  },
  order_delivered: {
    category: 'UTILITY',
    roman: 'Khushkhabri {{1}}! Order {{2}} deliver ho gaya. Aap ki kamai: {{3}}. Yeh 14 din baad payment ke liye tayyar hogi.',
    en: 'Good news {{1}}! Order {{2}} was delivered. You earned {{3}}. It will be ready for payment after 14 days.',
  },
  answer: {
    category: 'UTILITY',
    roman: 'Salam {{1}}! Aap ke sawal ka jawab: {{2}} . Aur kuch poochna ho to yahin likhein.',
    en: 'Hi {{1}}! The answer to your question: {{2}} . If there is anything else, just write here.',
  },
  /** Her first week: one task each morning, with the buttons Ho gaya, Sun lein, Call karein. */
  task1: {
    category: 'MARKETING',
    roman: 'Aaj ka kaam (1/7): apni Instagram bio mein apna code {{1}} likhein. Do minute ka kaam hai.',
    en: "Today's task (1/7): put your code {{1}} in your Instagram bio. It takes two minutes.",
  },
  task2: {
    category: 'MARKETING',
    roman: 'Aaj ka kaam (2/7): das logon ke naam likhein jo aap ko jaante hain: cousin, dost, class fellow, ammi ki saheli.',
    en: "Today's task (2/7): write down ten people who know you: a cousin, a friend, a classmate, your mother's friend.",
  },
  task3: {
    category: 'MARKETING',
    roman: 'Aaj ka kaam (3/7): pehle paanch naamon ko alag alag voice note bhejein: "Yeh dekho, maine Posheri ka suit pehna hai. Pasand hai to size batao, main link bhejti hoon."',
    en: 'Today\'s task (3/7): send the first five names a voice note each: "Look, I\'m wearing this Posheri suit. If you like it, tell me your size and I\'ll send the link."',
  },
  task4: {
    category: 'MARKETING',
    roman: 'Aaj ka kaam (4/7): baqi paanch ko voice note bhejein, aur jis ne jawab diya usay apna link bhejein.',
    en: "Today's task (4/7): send the other five their voice note, and send your link to everyone who replied.",
  },
  task5: {
    category: 'MARKETING',
    roman: 'Aaj ka kaam (5/7): piece pehan kar video banayein. Apna qad aur size batayein, phir baithein, chalein aur ghoomein.',
    en: "Today's task (5/7): film yourself wearing the piece. Say your height and size, then sit, walk and turn.",
  },
  task6: {
    category: 'MARKETING',
    roman: 'Aaj ka kaam (6/7): video post karein. Caption ke aakhir mein likhein: Comment LINK. Yeh bhi batayein ke piece gift hai aur aap ko commission milta hai.',
    en: "Today's task (6/7): post the video. End the caption with: Comment LINK. Say that the piece was a gift and that you earn commission.",
  },
  task7: {
    category: 'MARKETING',
    roman: 'Aaj ka kaam (7/7): jis jis ne comment ya tareef ki, har ek ko apna link DM karein. Phir Story par apna link lagayein.',
    en: "Today's task (7/7): DM your link to everyone who commented or praised it. Then put your link in your Story.",
  },
  /** The same evening, if she has not answered. {{2}} is the task itself. */
  evening: {
    category: 'MARKETING',
    roman: 'Salam {{1}}! Aaj ka kaam abhi baqi hai: {{2}} Koi mushkil ho to yahin likh dein, main madad karti hoon.',
    en: "Hi {{1}}! Today's task is still open: {{2}} If anything is in the way, write here and I'll help.",
  },
  /** After two silent days, with the buttons Waqt nahi mila, Samajh nahi aaya, Parcel ya size. */
  silent: {
    category: 'MARKETING',
    roman: 'Salam {{1}}! Do din se aap ki khabar nahi. Kya rukawat hai?',
    en: "Hi {{1}}! I haven't heard from you in two days. What's in the way?",
  },
  /** She posted. */
  posted: {
    category: 'MARKETING',
    roman: 'Aap ki post dekh li {{1}}, zabardast! Ab agla qadam: jis jis ne comment ya tareef ki, har ek ko ek ghantay ke andar apna link DM karein. Link: {{2}} . Koi sawal ho to yahin likhein.',
    en: 'I saw your post, {{1}}. Well done! Next step: within the hour, DM your link to everyone who commented or praised it. Link: {{2}} . Any question, just write here.',
  },
} satisfies Record<string, Text & { category: 'MARKETING' | 'UTILITY' }>;
export type TemplateId = keyof typeof TEMPLATES;
/** The buttons under a task and under the question after two silent days. WhatsApp allows 20 letters. */
export const BTN = {
  done: { roman: 'Ho gaya', en: 'Done' }, hear: { roman: 'Sun lein', en: 'Listen' }, call: { roman: 'Call karein', en: 'Call' },
  time: { roman: 'Waqt nahi mila', en: 'No time' }, unclear: { roman: 'Samajh nahi aaya', en: 'Not clear' }, parcel: { roman: 'Parcel ya size', en: 'Parcel or size' },
} satisfies Record<string, Text>;
/** Which forms carry which buttons. */
export const FORM_BUTTONS: Partial<Record<TemplateId, Array<keyof typeof BTN>>> = {
  task1: ['done', 'hear', 'call'], task2: ['done', 'hear', 'call'], task3: ['done', 'hear', 'call'], task4: ['done', 'hear', 'call'],
  task5: ['done', 'hear', 'call'], task6: ['done', 'hear', 'call'], task7: ['done', 'hear', 'call'], silent: ['time', 'unclear', 'parcel'],
};
/** What Meta is shown in place of the blanks when a form is sent for approval. */
/** Meta reads each form in the language it is filed under: Roman Urdu as Urdu, English as English. Filed under the wrong one, a form is refused. */
export const formLang = (lang: 'roman' | 'en') => (lang === 'en' ? 'en' : 'ur');
type Ex = string | { roman: string; en: string };
const EX = {
  good: { roman: 'apna qad aur size bataya', en: 'she said her height and size' },
  add: { roman: 'caption ke aakhir mein "Comment LINK" likhein', en: 'end the caption with "Comment LINK"' },
  nums: { roman: 'pehli sale abhi baqi hai', en: 'your first sale is still to come' },
  score: { roman: 'Is hafte ka scoreboard: abhi tak kisi ki sale nahi hui.', en: "This week's scoreboard: nobody has a sale yet." },
  task: { roman: 'apni bio mein apna code likhein', en: 'put your code in your bio' },
  answer: { roman: 'Delivery poore Pakistan mein Rs 350 hai.', en: 'Delivery is Rs 350 anywhere in Pakistan.' },
  today: { roman: 'apni Instagram bio mein apna code MAHAM10 likhein. Do minute ka kaam hai.', en: 'put your code MAHAM10 in your Instagram bio. It takes two minutes.' },
};
/** A made-up example for every blank, as Meta asks; only Meta's reviewer sees these. */
export const FORM_EXAMPLES: Record<TemplateId, Ex[]> = {
  monday: ['Maham', '@sana.styles', 'https://www.instagram.com/reel/DhVFQ0eB7We/', EX.good, EX.add, EX.nums, EX.score, EX.task],
  monday_call: ['Maham', '@sana.styles', 'https://www.instagram.com/reel/DhVFQ0eB7We/', EX.good, EX.add, EX.nums, EX.score, EX.task, 'https://coach.posheri.com/call/abc123'],
  call: ['Maham', 'https://coach.posheri.com/call/abc123'],
  parcel: ['Maham', 'Olive Bloom Kurta', 'https://posheri.com/discount/MAHAM10'],
  order_new: ['Maham', '#1042', 'Rs 527'], order_delivered: ['Maham', '#1042', 'Rs 527'],
  answer: ['Maham', EX.answer],
  task1: ['MAHAM10'], task2: [], task3: [], task4: [], task5: [], task6: [], task7: [],
  evening: ['Maham', EX.today], silent: ['Maham'],
  posted: ['Maham', 'https://posheri.com/discount/MAHAM10'],
};
/** The note Mirza gets when something waits for him and his 24 hours are over. */
export const OWNER_FORM = 'Affiliate coach: {{1}}. Reply OK to see it.';

/** The seven tasks as the voice says them on the button Sun lein: no number, and her code is not read out. */
/** How the name is spelled for the voice that records the task notes, chosen by Mirza by ear on 2 Jan 2027: written "Posheri" or in Urdu letters she said it wrong. Only the voice reads this; no woman sees it. */
export const VOICE_NAME = { ur: 'Pochérie', en: 'Pochéri' };
export const WEEK_VOICE: Array<{ ur: string; en: string }> = [
  { ur: 'آج کا کام: اپنی انسٹاگرام بائیو میں اپنا کوڈ لکھیں۔ دو منٹ کا کام ہے۔', en: "Today's task: put your code in your Instagram bio. It takes two minutes." },
  { ur: 'آج کا کام: دس لوگوں کے نام لکھیں جو آپ کو جانتے ہیں: کزن، دوست، کلاس فیلو، امی کی سہیلی۔', en: "Today's task: write down ten people who know you: a cousin, a friend, a classmate, your mother's friend." },
  { ur: 'آج کا کام: پہلے پانچ ناموں کو الگ الگ وائس نوٹ بھیجیں۔ کہیں: یہ دیکھو، میں نے ' + VOICE_NAME.ur + ' کا سوٹ پہنا ہے۔ پسند ہے تو سائز بتاؤ، میں لنک بھیجتی ہوں۔', en: "Today's task: send the first five names a voice note each. Say: Look, I'm wearing this " + VOICE_NAME.en + " suit. If you like it, tell me your size and I'll send the link." },
  { ur: 'آج کا کام: باقی پانچ کو وائس نوٹ بھیجیں، اور جس نے جواب دیا اسے اپنا لنک بھیجیں۔', en: "Today's task: send the other five their voice note, and send your link to everyone who replied." },
  { ur: 'آج کا کام: پیس پہن کر ویڈیو بنائیں۔ اپنا قد اور سائز بتائیں، پھر بیٹھیں، چلیں اور گھومیں۔', en: "Today's task: film yourself wearing the piece. Say your height and size, then sit, walk and turn." },
  { ur: 'آج کا کام: ویڈیو پوسٹ کریں۔ کیپشن کے آخر میں لکھیں: کمنٹ لنک۔ یہ بھی بتائیں کہ پیس گفٹ ہے اور آپ کو کمیشن ملتا ہے۔', en: "Today's task: post the video. End the caption with: Comment LINK. Say that the piece was a gift and that you earn commission." },
  { ur: 'آج کا کام: جس جس نے کمنٹ یا تعریف کی، ہر ایک کو اپنا لنک ڈی ایم کریں۔ پھر اسٹوری پر اپنا لنک لگائیں۔', en: "Today's task: DM your link to everyone who commented or praised it. Then put your link in your Story." },
];

/** What she reads after a button in her first week. */
export const WEEK = {
  task_done: { roman: 'Zabardast {name}! Kal subah agla kaam bhejti hoon.', en: "Well done {name}! I'll send the next task tomorrow morning." },
  week_done: { roman: 'Bohat khoob {name}! Pehla hafta mukammal. Ab har Monday ek post aur hafte ka ek kaam aaye ga. Jab chahein yahin likhein.', en: 'Well done {name}! Your first week is complete. From now on you get one post and one task every Monday. Write here whenever you like.' },
  why_time: { roman: 'Koi baat nahi. Jab do minute milein, bas yeh ek kaam kar lein: {task}', en: 'No problem. When you have two minutes, just do this one thing: {task}' },
  why_unclear: { roman: 'Main samjha deti hoon. "Sun lein" dabayein to bol kar batati hoon, ya "Call karein" dabayein to 5 minute baat kar lete hain.', en: 'Let me explain. Press "Listen" and I\'ll say it out loud, or press "Call" and we talk for 5 minutes.' },
} satisfies Record<string, Text>;
/** The Monday scoreboard: numbers only, never another woman's name. */
export const SCORE = {
  none: { roman: 'Is hafte ka scoreboard: abhi tak kisi ki sale nahi hui. Jo pehli sale laye gi, wohi sab se aage hogi.', en: "This week's scoreboard: nobody has a sale yet. Whoever brings the first one takes the lead." },
  some: { roman: 'Is hafte ka scoreboard: aap {rank} number par hain, {n} affiliates mein. Sab se aage wali ki {top} sales hain, aap ki {mine}.', en: "This week's scoreboard: you are number {rank} of {n} affiliates. The leader has {top} sales, you have {mine}." },
  gap: { roman: rs(B.firstRs) + ' bonus se aap 1 sale door hain.', en: 'You are 1 sale away from the ' + rs(B.firstRs) + ' bonus.' },
} satisfies Record<string, Text>;

/** A form may not have an empty place: this stands where we do not know her name ("Salam ji!"). */
export const NO_NAME: Text = { roman: 'ji', en: 'dear' };

/** The lines Monday's message and the call are put together from. Only things that can be read from the post itself. */
export const GOOD = {
  sold: { roman: 'is hafte in ke code se order aaya', en: 'an order came in with her code this week', ur: 'اس ہفتے ان کے کوڈ سے آرڈر آیا' },
  size: { roman: 'apna qad aur size bataya', en: 'she says her height and size', ur: 'اپنا قد اور سائز بتایا' },
  link: { roman: 'aakhir mein "Comment LINK" likha', en: 'she ends with "Comment LINK"', ur: 'آخر میں کمنٹ لنک لکھا' },
  honest: { roman: 'apni sachi raaye likhi', en: 'she gives her honest opinion', ur: 'اپنی سچی رائے لکھی' },
  named: { roman: 'dress ka naam likha', en: 'she names the dress', ur: 'ڈریس کا نام لکھا' },
  quick: { roman: 'parcel milte hi post ki', en: 'she posted as soon as the parcel came', ur: 'پارسل ملتے ہی پوسٹ کی' },
} satisfies Record<string, Spoken>;
export const ADD = {
  size: { roman: 'apna qad aur size batayein', en: 'say your height and size', ur: 'اپنا قد اور سائز بتائیں' },
  link: { roman: 'caption ke aakhir mein "Comment LINK" likhein', en: 'end the caption with "Comment LINK"', ur: 'کیپشن کے آخر میں کمنٹ لنک لکھیں' },
  reply: { roman: 'tareef karne walon ko bhi apna link bhejein', en: 'send your link to those who only praise it, too', ur: 'تعریف کرنے والوں کو بھی اپنا لنک بھیجیں' },
} satisfies Record<string, Spoken>;
export const TASKS: Spoken[] = [
  { roman: 'das jaanne walon ko voice note bhejein', en: 'send a voice note to ten people who know you', ur: 'دس جاننے والوں کو وائس نوٹ بھیجیں' },
  { roman: 'apni bio mein apna code likhein', en: 'put your code in your bio', ur: 'اپنی بائیو میں اپنا کوڈ لکھیں' },
  { roman: 'apni Story par apna link lagayein', en: 'put your link in your Story', ur: 'اپنی اسٹوری پر اپنا لنک لگائیں' },
  { roman: 'jis ne pichle hafte poocha tha, usay dobara message karein', en: 'write again to everyone who asked last week', ur: 'جس نے پچھلے ہفتے پوچھا تھا، اسے دوبارہ میسج کریں' },
  { roman: 'jis ne khareeda, us se photo aur sacha review mangein', en: 'ask everyone who bought for a photo and an honest review', ur: 'جس نے خریدا، اس سے فوٹو اور سچا ریویو مانگیں' },
];
export const HER_NUMBERS = {
  none: { roman: 'pehli sale abhi baqi hai', en: 'your first sale is still to come' },
  some: { roman: 'is mahine {delivered} deliver, {pending} raaste mein', en: '{delivered} delivered this month, {pending} on the way' },
} satisfies Record<string, Text>;

export function fill(t: string, v: Record<string, string | number> = {}) {
  const out = t.replace(/\{(\w+)\}/g, (_, k) => (k in v ? String(v[k]) : `{${k}}`));
  if (/\{\w+\}/.test(out)) throw new Error('TEXT_NOT_FILLED: ' + out.match(/\{\w+\}/)![0]);
  return out;
}
/** The same, for a sentence with her name in it. Without a name the sentence simply has none: "Salam!" */
export const fillNamed = (t: string, name: string, v: Record<string, string | number> = {}) => fill(name ? t : t.replace(/ \{name\}/g, ''), { ...v, name });
/** Template values: one line, no tabs, no long gaps, never empty (WhatsApp refuses those). */
export const oneLine = (s: string) => s.replace(/\s*\n+\s*/g, ' / ').replace(/[\t ]+/g, ' ').trim() || '-';
export const renderTemplate = (id: TemplateId, lang: Lang, params: string[]) =>
  TEMPLATES[id][lang].replace(/\{\{(\d+)\}\}/g, (_, n) => {
    const v = params[Number(n) - 1];
    if (v === undefined) throw new Error(`TEMPLATE_NOT_FILLED: ${id} {{${n}}}`);
    return v;
  });
