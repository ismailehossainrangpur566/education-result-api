শিক্ষা বার্তা — Vercel Result API Server
========================================
এই প্যাকেজে Vercel API server এবং Wapka-র আপডেট করা app.js রয়েছে।

গুরুত্বপূর্ণ সীমাবদ্ধতা
----------------------
- Vercel server আপনার Wapka সাইট থেকে তৃতীয় পক্ষের API-তে server-side request পাঠায়।
  এতে browser CORS বাধা এড়ানো যায়; কিন্তু upstream API চালু থাকা, সঠিক তথ্য দেওয়া,
  বোর্ড/পরীক্ষা সমর্থন ও provider-এর নীতির ওপর ফলাফল পাওয়া নির্ভর করবে।
- api.bangladeshgov.org একটি তৃতীয় পক্ষের সেবা, সরকারি API নয়।
  Provider-এর প্রকাশিত ডকুমেন্টেশন: https://eboardresultsapp.com/api/
- সরকারি Education Board Results পোর্টালে CAPTCHA আছে। এই প্যাকেজ CAPTCHA bypass করে না,
  সরকারি সিস্টেমে অননুমোদিত প্রবেশ করে না, API ডাউন থাকলে ফলাফল বানিয়ে দেখায় না।
- ফলাফলের চূড়ান্ত যাচাই সরকারি পোর্টালে করুন: https://educationboardresults.gov.bd/

ধাপ ১ — GitHub repository তৈরি
-------------------------------
1. ZIP Extract করুন।
2. GitHub-এ নতুন repository তৈরি করুন।
3. ZIP-এর ভেতরের সব ফাইল/ফোল্ডার repository-র ROOT-এ upload করুন।
   api ফোল্ডার, package.json এবং vercel.json সরাসরি root-এ থাকতে হবে।
4. https://vercel.com/new খুলে ওই GitHub repository Import করুন।
5. Framework Preset: Other; Root Directory: repository root রাখুন।
6. Deploy চাপুন।

ধাপ ২ — API server পরীক্ষা
--------------------------
Deploy শেষে Vercel URL পাবেন, যেমন https://your-project.vercel.app
ব্রাউজারে খুলুন:
https://your-project.vercel.app/api/result
সফল হলে JSON-এ "status":"ready" দেখা যাবে।

ধাপ ৩ — Wapka-তে app.js আপডেট
-----------------------------
1. ZIP-এর WAPKA-UPDATE/app.js খুলুন।
2. RESULT_API_URL খুঁজুন:
   const RESULT_API_URL = 'https://YOUR-VERCEL-PROJECT.vercel.app/api/result';
3. YOUR-VERCEL-PROJECT-এর জায়গায় আপনার আসল Vercel domain বসান।
4. সম্পূর্ণ app.js Wapka-র app.js (Content Type: JS)-এ Replace করে Save/Publish করুন।
5. Browser-এ Ctrl+F5 দিন।

ধাপ ৪ — Wapka Origin অন্য হলে
------------------------------
ডিফল্ট অনুমোদিত Origin: https://educationresult.wapka.website
আপনার সাইটের সঠিক Origin আলাদা হলে Vercel Project > Settings > Environment Variables-এ
ALLOWED_ORIGINS নামে variable তৈরি করে মান দিন, যেমন:
https://your-site.wapka.website
একাধিক origin হলে comma দিয়ে আলাদা করুন। Save করে নতুন Deployment দিন।

API Request format
------------------
POST /api/result
Content-Type: application/json
{"exam":"ssc","year":"2025","board":"dhaka","roll":"123456","reg":"1234567890"}
