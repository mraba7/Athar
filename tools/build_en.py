"""English layer for the seeds: web/data/seeds.en.json, one entry per seed, same order.
Titles, hints and quizzes are ours (UI text). The translation of each text is published work,
never ours: hadith from the English editions of Sahih al-Bukhari and Sahih Muslim (the same
hadith-json dataset the Arabic comes from, full narration), Quran from Sahih International
(api.quran.com translation 20), cached in tools/en_quran.json.
Usage: python3 -I tools/build_en.py [--fetch]"""
import sys,os,json,re,urllib.request
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
from lib import B,M
ROOT=os.path.join(HERE,'..')
S=json.load(open(os.path.join(ROOT,'web','data','seeds.json'),encoding='utf-8'))

# (title, hint, question, options, pre) — same order as seeds.json; the right option is at the
# same index as in Arabic.
EN=[
('Guiding to good','Today, point one person to some good you know.','Whoever guides to good gets…',['the reward of the one who does it','half the reward of the one who does it','the reward of guiding only'],''),
('Two light words','Two phrases you can say in seconds.','The two phrases are: Subhan Allah wa bihamdihi, Subhan Allah…',['al-ʿAẓīm (the Magnificent)','al-Karīm (the Generous)','al-Ḥalīm (the Forbearing)'],''),
('The master of seeking forgiveness','Said in the day and at night, as the hadith says.','It begins with…',['O Allah, You are my Lord, none has the right to be worshipped but You','I seek forgiveness from Allah the Magnificent','Our Lord, we have wronged ourselves'],''),
('The dua for distress','Said in distress and hardship.','When did the Prophet ﷺ say this dua?',['in distress','when travelling','when eating'],'The Messenger of Allah ﷺ used to say in distress:'),
('A dua the Prophet ﷺ taught Abu Bakr','Said in the prayer.','Abu Bakr asked for a dua to say in his…',['prayer','travel','illness'],'Abu Bakr as-Siddiq said to the Prophet ﷺ: Teach me a dua to say in my prayer. He said:'),
("The Prophet's most frequent dua",'One dua for the good of this world and the next.','This dua was…',["the Prophet's most frequent dua",'the travel dua','the dua for entering the mosque'],'The most frequent dua of the Prophet ﷺ was:'),
('Refuge from worry and grief','Refuge from eight things in one dua.','The dua begins with refuge from…',['worry and grief','poverty and illness','injustice and ignorance'],'The Prophet ﷺ used to say:'),
('Guidance, piety, chastity and sufficiency','Four requests in a short dua.','In the dua: guidance, piety, chastity and…',['sufficiency','patience','knowledge'],'The Prophet ﷺ used to say:'),
('Before sleep and on waking','One line before sleeping, one on waking.','What did the Prophet ﷺ say when he wanted to sleep?',['In Your name, O Allah, I die and I live','Praise be to Allah who gave us life','Subhan Allah wa bihamdihi'],''),
('Subhan Allah wa bihamdihi, a hundred times','A hundred times a day.','How many times a day?',['a hundred times','ten times','three times'],''),
('A treasure of Paradise','A short phrase: learn it and repeat it.','Which phrase is a treasure of Paradise?',['La hawla wa la quwwata illa billah','Subhan Allah','Allahu akbar'],'The Prophet ﷺ said to Abu Musa al-Ashʿari:'),
('Four phrases said three times','Said three times.','How many times did the Prophet ﷺ say them?',['three times','a hundred times','seven times'],'The Prophet ﷺ said to Juwayriya (may Allah be pleased with her), having left her after the dawn prayer and come back in the late morning while she was still sitting:'),
('Sending blessings on the Prophet ﷺ','Send blessings on the Prophet ﷺ now.','Whoever sends one blessing on the Prophet ﷺ, Allah blesses him…',['ten times','a hundred times','three times'],''),
('The last verses of al-Baqarah','The last two verses of al-Baqarah are read at night.','When are the two verses read?',['at night','after Fajr','when travelling'],''),
('Surat al-Ikhlas','A short surah of four verses.','Surat al-Ikhlas equals…',['a third of the Quran','half of the Quran','a quarter of the Quran'],'The Messenger of Allah ﷺ said about the surah «Say: He is Allah, One»:'),
('The siwak','Use the siwak with the prayer.','The siwak with…',['every prayer','the Friday prayer only','the Fajr prayer only'],''),
('Advice of three things','Three sunnahs: fasting, Duha and Witr.','How many days a month in the advice?',['three days','one day','seven days'],'Abu Hurayra (may Allah be pleased with him) said:'),
('The two rakʿahs of Fajr','Two rakʿahs before the Fajr prayer.','The two rakʿahs of Fajr are better than…',['this world and all it contains','a night of prayer','a day of fasting'],''),
('Little but constant','Pick a small deed and keep it up.','The deeds most loved by Allah…',['are the most constant, even if small','are the most numerous','are the hardest'],''),
('A dua in their absence','Make dua now for someone without them knowing.','What does the angel say?',['Amin, and the same for you','May Allah bless you','May Allah reward you'],''),
('Love for your brother','Wish for others what you wish for yourself.','…until he loves for his brother what he loves for…',['himself','his family','his child'],''),
('Speak good or stay silent','Before you speak: is it good?','Let him speak good or…',['stay silent','apologise','leave'],''),
("Don't be angry",'Advice of two words.','What was the advice?',["Don't be angry","Don't be sad","Don't rush"],''),
('Even half a date','Give something today, even a little, or a kind word.','Whoever has nothing, then with…',['a kind word','a dua','a smile'],''),
('The truly strong','Strength is to control yourself in anger.','The strong one controls himself in…',['anger','fear','hunger'],''),
('Learn the Quran and teach it','Teach someone a verse or a short surah.','The best of you learn the Quran and…',['teach it','memorise it','recite it'],''),
('Fasting on Monday','Fast on Monday.','The Prophet ﷺ was asked about fasting on…',['Monday','Saturday','Wednesday'],'From the hadith about the fasting of the Prophet ﷺ:'),
('Bathing and coming early for Jumuʿah','Bathe and go early to the Friday prayer.','Whoever goes in the first hour is as if he offered…',['a camel','a cow','a ram'],''),
('Listening to the khutbah','Listen while the imam gives the khutbah.','When is this?',['while the imam gives the khutbah','before the adhan','after the prayer'],''),
('An hour on Friday','Make much dua on Friday.','On which day is this hour?',['Friday','Monday','Saturday'],'The Messenger of Allah ﷺ mentioned Friday and said:'),
('Tasbih after the prayer','After every prayer: tasbih, tahmid and takbir, then complete the hundred.','How many times is the tasbih after the prayer?',['thirty-three','ten','a hundred'],''),
('After the salam of the prayer','Seek forgiveness three times after the prayer, then say it.','How many times did the Prophet ﷺ seek forgiveness when he finished his prayer?',['three times','once','seven times'],''),
('The last third of the night','Make dua and seek forgiveness late at night.','When is this?',['when the last third of the night remains','early in the night','after Dhuhr'],''),
('A hundred tasbih morning and evening','A hundred times in the morning, a hundred in the evening.','When is it said?',['morning and evening','after Dhuhr only','at bedtime only'],''),
('Fasting Ramadan','Fast Ramadan with faith, hoping for reward.','Whoever fasts Ramadan out of faith and…',['hoping for reward','striving','following others'],''),
('Six days of Shawwal','Fast six days of Shawwal after Ramadan.','How many days of Shawwal?',['six','three','ten'],''),
('Fasting the day of ʿArafah','Fast the day of ʿArafah.','Fasting the day of ʿArafah expiates the past year and…',['the coming one','the one before it','half a year'],'From the hadith about the fasting of the Prophet ﷺ:'),
('Fasting the day of ʿAshura','Fast the day of ʿAshura.',"Fasting the day of ʿAshura expiates…",['the past year','two years','the past month'],'From the hadith about the fasting of the Prophet ﷺ:'),
('Near, answering the dua','Ask Allah now for what you need.','What did Allah say of Himself in the verse?',['I am near','I am hearing','I am knowing'],''),
('Remember Me, I will remember you','Remember Allah now.','Remember Me…',['I will remember you','I will have mercy on you','I will forgive you'],''),
('Hearts find rest','When your chest feels tight, remember Allah.','By what do hearts find rest?',['the remembrance of Allah','much wealth','long life'],''),
("Don't despair of Allah's mercy","Don't lose hope in Allah's mercy.",'Indeed, Allah forgives sins…',['all of them','the small ones','the old ones'],''),
('Starting with the right','Start with the right: dressing, wudu, combing, in everything.','The Prophet ﷺ liked starting with the right in…',['all his affairs','eating only','wudu only'],''),
('Wudu before sleep','Make wudu before sleeping, lie on your right side, and say the dua.','On which side does he sleep?',['the right','the left','on the back'],''),
('Dusting the bed before sleep','Dust off your bed before sleeping, then say the dua.','What does he do before lying on his bed?',['dusts off his bed','changes his pillow','turns off the light'],''),
('Greeting the mosque','Pray two rakʿahs when you enter the mosque, before sitting.','When are the two rakʿahs prayed?',['before sitting','after sitting','before leaving'],''),
("Repeat the mu'adhdhin's words",'Repeat the next adhan along with the muʾadhdhin.','What do we say when we hear the call?',["what the muʾadhdhin says",'Subhan Allah','nothing'],''),
('The dua after the adhan','Say it when you hear the adhan.','What becomes due to whoever says it?',['the intercession of the Prophet ﷺ','Paradise','forgiveness'],''),
('Siwak on entering the house','Use the siwak when you enter your home.','What did he start with on entering his house?',['the siwak','the greeting','wudu'],''),
('Spread the salam','Greet those you know and those you do not.','What makes us love one another?',['spreading the salam','charity','fasting'],''),
('Say bismillah, eat with your right','Say bismillah, eat with your right hand, and from what is near you.','With which hand does he eat?',['the right','the left','either'],'The Prophet ﷺ said to ʿUmar ibn Abi Salamah when he was a boy:'),
('Three breaths when drinking','Drink in three sips, breathing outside the vessel between them.','How many times did he breathe while drinking?',['three times','once','five times'],''),
('Voluntary prayer at home','Pray the sunnah and voluntary prayers at home.',"A man's best prayer is in his house, except…",['the obligatory','the Witr','the Duha'],''),
('Lying down after the sunnah of Fajr','After the sunnah of Fajr, lie down a little on your right side.','On which side did he lie down?',['the right','the left','on the back'],''),
('Praising Allah when sneezing','Praise Allah when you sneeze, and answer your brother when he does.','What does one who sneezes say?',['Al-hamdu lillah','Subhan Allah','Astaghfirullah'],''),
('Holding back a yawn','When you yawn, hold it back as much as you can.','Yawning is from…',['Shaytan','tiredness','hunger'],''),
('A beneficial rain','Say it when you see rain.','When did he say it?',['when he saw rain','when he heard thunder','when he left his house'],''),
('Putting out the lamps at bedtime','Turn off the lights, close the doors and cover the food before sleeping.','When are the lamps put out?',['at night when we sleep','after Maghrib','at Fajr'],''),
('Remembering Allah on entering the house','Remember Allah when you enter your home and when you eat.','What does Shaytan say when Allah is remembered?',['No place to stay and no supper for you','You have found a place to stay','nothing'],''),
('La ilaha illallah, a hundred times','Say it a hundred times in your day.','How many times a day is it said?',['a hundred times','ten times','once'],''),
('The words dearest to Allah','Subhan Allah, al-hamdu lillah, la ilaha illallah, Allahu akbar.','How many phrases are dearest to Allah?',['four','three','five'],''),
('The dhikr after wudu','After your next wudu, say the two testimonies.','What is opened for whoever says it after wudu?',['the eight gates of Paradise','one gate','nothing'],''),
('Pleased with Allah as Lord','Say it when you hear the muʾadhdhin.','What is forgiven for whoever says it?',['his sins','half his sins','nothing'],''),
('Dua for entering and leaving the mosque','Say it when you enter the mosque and when you leave.','What does he say when leaving the mosque?',['O Allah, I ask You of Your bounty','O Allah, open for me the gates of Your mercy','nothing'],''),
('From the loss of Your blessing','Seek refuge from losing the blessings Allah gave you.','From what did the Prophet ﷺ first seek refuge?',["the loss of Allah's blessing",'poverty','illness'],''),
('Turner of hearts','Ask Allah to keep your heart firm on obeying Him.','Towards what do we ask Allah to turn our hearts?',['obeying Him','this world','comfort'],''),
('Set right my religion, my world and my hereafter','Say it for yourself and for those you love.','What is the safeguard of your affairs?',['religion','wealth','family'],''),
('Knowledge that does not benefit','Seek refuge from useless knowledge and a heart that is not humble.','From which heart did he seek refuge?',['a heart that is not humble','a hard heart','a sad heart'],''),
('Charity every day','Today say a kind word, or remove something harmful from the road.','A kind word is…',['charity','a duty','extra'],''),
('Never belittle any good','Smile at the people you meet today.','Even if you meet your brother with…',['a cheerful face','a gift','money'],''),
('Allah is gentle','Be gentle today with your family and those around you.','What does Allah love?',['gentleness','harshness','haste'],''),
('Keeping ties of kinship','Call a relative today.','Whoever would like his provision to be increased…',['let him keep ties of kinship','let him give charity','let him fast'],''),
('He looks at your hearts','Set right your heart and your deeds: that is where Allah looks.','What does Allah look at?',['hearts and deeds','faces','wealth'],''),
('Purity is half of faith','Say: al-hamdu lillah. It fills the scale.','Purity is…',['half of faith','all of faith','a quarter of faith'],''),
('Charity never decreases wealth','Give something today, even a little, and pardon someone who wronged you.','Whoever humbles himself for Allah…',['Allah raises him','Allah makes him rich','people love him'],''),
('Make things easy','Make things easy for those around you today, and give good news.','Make things easy, and do not…',['make them hard','delay','be angry'],''),
('True richness is of the soul','Be content with what you have today.','True richness is…',['richness of the soul','much money','many children'],''),
('Ayat al-Kursi','Read it now, reflecting.','Allah, there is no god but He…',['the Ever-Living, the Sustainer','the Mighty, the Wise','the Forgiving, the Merciful'],''),
("Let not our hearts deviate",'Say it for a firm heart.','What do we ask Allah in the verse?',['not to let our hearts deviate','wealth','a long life'],''),
('The dua of Dhun-Nun','Say it when something weighs on you.','Who said this dua?',['Yunus (Jonah), peace be upon him','Musa (Moses), peace be upon him','Ibrahim (Abraham), peace be upon him'],''),
('Allah is sufficient for us','Say it when you are afraid or worried.','Sufficient for us is Allah…',['and He is the best Disposer of affairs','and He is the best Protector','and He is the best Helper'],''),
('With hardship comes ease','Good news: with every hardship there is ease.','For indeed, with hardship…',['comes ease','comes patience','comes reward'],''),
]
assert len(EN)==len(S),(len(EN),len(S))

NAR={'أبي أيوب الأنصاري':'Abu Ayyub al-Ansari','أبي الدرداء':'Abu ad-Dardaʾ','أبي بكر الصديق':'Abu Bakr as-Siddiq','أبي حميد أو أبي أسيد':'Abu Humayd or Abu Usayd','أبي ذر':'Abu Dharr','أبي سعيد الخدري':'Abu Saʿid al-Khudri','أبي قتادة الأنصاري':'Abu Qatadah al-Ansari','أبي قتادة':'Abu Qatadah','أبي مالك الأشعري':'Abu Malik al-Ashʿari','أبي مسعود الأنصاري':'Abu Masʿud al-Ansari','أبي موسى الأشعري':'Abu Musa al-Ashʿari','أبي هريرة':'Abu Hurayrah','أنس بن مالك':'Anas ibn Malik','ابن عباس':'Ibn ʿAbbas','البراء بن عازب':'al-Baraʾ ibn ʿAzib','ثوبان':'Thawban','جابر بن عبد الله':'Jabir ibn ʿAbdullah','جويرية أم المؤمنين':'Juwayriyah, Mother of the Believers','حذيفة بن اليمان':'Hudhayfah ibn al-Yaman','زيد بن أرقم':'Zayd ibn Arqam','زيد بن ثابت':'Zayd ibn Thabit','سعد بن أبي وقاص':'Saʿd ibn Abi Waqqas','سمرة بن جندب':'Samurah ibn Jundub','شداد بن أوس':'Shaddad ibn Aws','عائشة أم المؤمنين':'ʿAʾishah, Mother of the Believers','عبد الله بن عمر':'ʿAbdullah ibn ʿUmar','عبد الله بن عمرو':'ʿAbdullah ibn ʿAmr','عبد الله بن مسعود':'ʿAbdullah ibn Masʿud','عثمان بن عفان':'ʿUthman ibn ʿAffan','عدي بن حاتم':'ʿAdi ibn Hatim','عقبة بن عامر':'ʿUqbah ibn ʿAmir','عمر بن أبي سلمة':'ʿUmar ibn Abi Salamah'}
def nar(a):
    if not a: return ''
    m=re.match(r'عن (.+?) رضي الله عنه(?:ما|ا)?$',a); assert m,a
    k=m.group(1); assert k in NAR,k
    return f'From {NAR[k]} (may Allah be pleased with {"them" if a.endswith("عنهما") else "her" if a.endswith("عنها") else "him"})'
SHORT={'متفق عليه':'Bukhari & Muslim','رواه البخاري':'al-Bukhari','رواه مسلم':'Muslim','القرآن الكريم':'Quran'}
SRC={'متفق عليه':'Agreed upon (al-Bukhari and Muslim)','رواه البخاري':'Sahih al-Bukhari','رواه مسلم':'Sahih Muslim','القرآن الكريم':'The Noble Quran'}
LAFZ={'':'','واللفظ للبخاري':"al-Bukhari's wording",'واللفظ لمسلم':"Muslim's wording"}
SURA_EN={'البقرة':'al-Baqarah','آل عمران':'Al ʿImran','الرعد':'ar-Raʿd','الأنبياء':'al-Anbiyaʾ','الزمر':'az-Zumar','الشرح':'ash-Sharh','الإخلاص':'al-Ikhlas'}
SURA_NO={'البقرة':2,'الإخلاص':112}

QF=os.path.join(HERE,'en_quran.json')
QE=json.load(open(QF,encoding='utf-8')) if os.path.exists(QF) else {}
def keys():
    for s in S:
        if s['ref'][0]=='Q': yield s['ref'][1:]
        if s.get('verses'): yield from (f"{SURA_NO[s['verses']['sura']]}:{v['n']}" for v in s['verses']['items'])
if '--fetch' in sys.argv:
    for k in keys():
        if k in QE: continue
        u=f'https://api.quran.com/api/v4/verses/by_key/{k}?translations=20'
        req=urllib.request.Request(u,headers={'User-Agent':'athar-build/1.0','Accept':'application/json'})
        t=json.load(urllib.request.urlopen(req,timeout=20))['verse']['translations'][0]['text']
        QE[k]=re.sub(r'<sup[^>]*>.*?</sup>','',t).strip(); print(k,'ok')
    json.dump(dict(sorted(QE.items(),key=lambda kv:[int(x) for x in kv[0].split(':')])),open(QF,'w',encoding='utf-8'),ensure_ascii=False,indent=1)

def hadith_en(ref):
    bk=B if ref[0]=='B' else M; h=[x for x in bk if x['idInBook']==int(ref[1:])][0]['english']
    t=re.sub(r'\s+',' ',(h['narrator']+' '+h['text']).replace('Mes- senger','Messenger').replace('upgn','upon')).strip()
    return t
out=[]
for s,(title,hint,q,opts,pre) in zip(S,EN):
    assert len(opts)==len(s['opts'])
    assert bool(pre)==bool(s['pre']),(s['title'],pre)
    e=dict(title=title,hint=hint,q=q,opts=opts,pre=pre,nar=nar(s['nar']),src=SRC[s['src']],srcShort=SHORT[s['src']],lafz=LAFZ[s['lafz']])
    if s['ref'][0]=='Q':
        k=s['ref'][1:]; e['tr']=QE[k]; e['trBy']='Sahih International'; e['sura']=SURA_EN[s['sura']]
    else:
        e['tr']=hadith_en(s['ref']); e['trBy']=('Sahih al-Bukhari' if s['ref'][0]=='B' else 'Sahih Muslim')+', English edition (full narration)'
    if s.get('verses'):
        e['verses']=[QE[f"{SURA_NO[s['verses']['sura']]}:{v['n']}"] for v in s['verses']['items']]
        e['sura']=SURA_EN[s['verses']['sura']]
    out.append(e)
OUT=os.path.join(ROOT,'web','data','seeds.en.json')
json.dump(out,open(OUT,'w',encoding='utf-8'),ensure_ascii=False,indent=1)
print('wrote',len(out))
