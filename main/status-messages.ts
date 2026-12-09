export type StatusKey =
  | 'starting'
  | 'checking'
  | 'backingUp'
  | 'services'
  | 'welcome'
  | 'closing'
  | 'shutdownBackup'
  | 'saved';

export type StatusMessage = readonly [title: string, detail: string];
type StatusTable = Record<StatusKey, StatusMessage>;

const en: StatusTable = {
  starting: ['Starting GULF POS', 'Getting everything ready…'],
  checking: ['Checking your data', 'Verifying the database and keeping it healthy…'],
  backingUp: ['Backing up your data', 'Saving a safe copy before you start…'],
  services: ['Starting services', 'Almost there…'],
  welcome: ['Welcome to GULF POS', 'Opening your workspace…'],
  closing: ['Closing GULF POS', 'Saving your data. Please do not turn off the computer.'],
  shutdownBackup: ['Taking a backup', 'Please do not turn off the computer.'],
  saved: ['All saved', 'GULF POS will close in a moment.'],
};

const TABLES: Record<string, StatusTable> = {
  en,
  es: {
    starting: ['Iniciando GULF POS', 'Preparando todo…'],
    checking: ['Comprobando tus datos', 'Verificando la base de datos y manteniéndola sana…'],
    backingUp: ['Haciendo copia de seguridad', 'Guardando una copia segura antes de empezar…'],
    services: ['Iniciando servicios', 'Casi listo…'],
    welcome: ['Bienvenido a GULF POS', 'Abriendo tu espacio de trabajo…'],
    closing: ['Cerrando GULF POS', 'Guardando tus datos. No apagues el equipo.'],
    shutdownBackup: ['Haciendo copia de seguridad', 'No apagues el equipo.'],
    saved: ['Todo guardado', 'GULF POS se cerrará en un momento.'],
  },
  de: {
    starting: ['GULF POS wird gestartet', 'Alles wird vorbereitet…'],
    checking: ['Daten werden geprüft', 'Datenbank wird überprüft und in Ordnung gehalten…'],
    backingUp: ['Datensicherung läuft', 'Vor dem Start wird eine sichere Kopie gespeichert…'],
    services: ['Dienste werden gestartet', 'Gleich geschafft…'],
    welcome: ['Willkommen bei GULF POS', 'Ihr Arbeitsbereich wird geöffnet…'],
    closing: [
      'GULF POS wird beendet',
      'Ihre Daten werden gespeichert. Bitte den Computer nicht ausschalten.',
    ],
    shutdownBackup: ['Datensicherung läuft', 'Bitte den Computer nicht ausschalten.'],
    saved: ['Alles gespeichert', 'GULF POS schließt sich gleich.'],
  },
  tr: {
    starting: ['GULF POS başlatılıyor', 'Her şey hazırlanıyor…'],
    checking: ['Verileriniz kontrol ediliyor', 'Veritabanı doğrulanıyor ve sağlıklı tutuluyor…'],
    backingUp: ['Verileriniz yedekleniyor', 'Başlamadan önce güvenli bir kopya kaydediliyor…'],
    services: ['Hizmetler başlatılıyor', 'Neredeyse bitti…'],
    welcome: ["GULF POS'a hoş geldiniz", 'Çalışma alanınız açılıyor…'],
    closing: ['GULF POS kapatılıyor', 'Verileriniz kaydediliyor. Lütfen bilgisayarı kapatmayın.'],
    shutdownBackup: ['Yedek alınıyor', 'Lütfen bilgisayarı kapatmayın.'],
    saved: ['Her şey kaydedildi', 'GULF POS birazdan kapanacak.'],
  },
  th: {
    starting: ['กำลังเริ่ม GULF POS', 'กำลังเตรียมทุกอย่าง…'],
    checking: ['กำลังตรวจสอบข้อมูลของคุณ', 'กำลังตรวจสอบฐานข้อมูลและดูแลให้อยู่ในสภาพดี…'],
    backingUp: ['กำลังสำรองข้อมูล', 'กำลังบันทึกสำเนาที่ปลอดภัยก่อนเริ่มใช้งาน…'],
    services: ['กำลังเริ่มบริการ', 'เกือบเสร็จแล้ว…'],
    welcome: ['ยินดีต้อนรับสู่ GULF POS', 'กำลังเปิดพื้นที่ทำงานของคุณ…'],
    closing: ['กำลังปิด GULF POS', 'กำลังบันทึกข้อมูลของคุณ กรุณาอย่าปิดคอมพิวเตอร์'],
    shutdownBackup: ['กำลังสำรองข้อมูล', 'กรุณาอย่าปิดคอมพิวเตอร์'],
    saved: ['บันทึกทั้งหมดแล้ว', 'GULF POS จะปิดในอีกสักครู่'],
  },
  fil: {
    starting: ['Sinisimulan ang GULF POS', 'Inihahanda ang lahat…'],
    checking: ['Sinusuri ang iyong data', 'Bine-verify ang database at pinapanatiling maayos…'],
    backingUp: ['Bina-backup ang iyong data', 'Nagse-save ng ligtas na kopya bago magsimula…'],
    services: ['Sinisimulan ang mga serbisyo', 'Malapit na…'],
    welcome: ['Maligayang pagdating sa GULF POS', 'Binubuksan ang iyong workspace…'],
    closing: ['Isinasara ang GULF POS', 'Sine-save ang iyong data. Huwag patayin ang computer.'],
    shutdownBackup: ['Gumagawa ng backup', 'Huwag patayin ang computer.'],
    saved: ['Na-save na ang lahat', 'Magsasara ang GULF POS sandali lang.'],
  },
  fr: {
    starting: ['Démarrage de GULF POS', 'Préparation de tout…'],
    checking: [
      'Vérification de vos données',
      'Contrôle de la base de données et maintien en bon état…',
    ],
    backingUp: ['Sauvegarde de vos données', 'Enregistrement d’une copie sûre avant de commencer…'],
    services: ['Démarrage des services', 'Presque terminé…'],
    welcome: ['Bienvenue dans GULF POS', 'Ouverture de votre espace de travail…'],
    closing: ['Fermeture de GULF POS', 'Enregistrement de vos données. N’éteignez pas l’ordinateur.'],
    shutdownBackup: ['Sauvegarde en cours', 'N’éteignez pas l’ordinateur.'],
    saved: ['Tout est enregistré', 'GULF POS va se fermer dans un instant.'],
  },
  it: {
    starting: ['Avvio di GULF POS', 'Preparazione di tutto…'],
    checking: ['Controllo dei tuoi dati', 'Verifica del database e mantenimento in buona salute…'],
    backingUp: ['Backup dei tuoi dati', 'Salvataggio di una copia sicura prima di iniziare…'],
    services: ['Avvio dei servizi', 'Quasi fatto…'],
    welcome: ['Benvenuto in GULF POS', 'Apertura del tuo spazio di lavoro…'],
    closing: ['Chiusura di GULF POS', 'Salvataggio dei dati. Non spegnere il computer.'],
    shutdownBackup: ['Backup in corso', 'Non spegnere il computer.'],
    saved: ['Tutto salvato', 'GULF POS si chiuderà tra un istante.'],
  },
  pt: {
    starting: ['Iniciando o GULF POS', 'Preparando tudo…'],
    checking: ['Verificando seus dados', 'Conferindo o banco de dados e mantendo-o saudável…'],
    backingUp: ['Fazendo backup dos seus dados', 'Salvando uma cópia segura antes de começar…'],
    services: ['Iniciando serviços', 'Quase lá…'],
    welcome: ['Bem-vindo ao GULF POS', 'Abrindo seu espaço de trabalho…'],
    closing: ['Fechando o GULF POS', 'Salvando seus dados. Não desligue o computador.'],
    shutdownBackup: ['Fazendo backup', 'Não desligue o computador.'],
    saved: ['Tudo salvo', 'O GULF POS será fechado em instantes.'],
  },
  ru: {
    starting: ['Запуск GULF POS', 'Подготовка…'],
    checking: ['Проверка данных', 'Проверяем базу данных и поддерживаем её в порядке…'],
    backingUp: ['Резервное копирование', 'Сохраняем надёжную копию перед началом работы…'],
    services: ['Запуск служб', 'Почти готово…'],
    welcome: ['Добро пожаловать в GULF POS', 'Открываем рабочее пространство…'],
    closing: ['Закрытие GULF POS', 'Сохраняем ваши данные. Не выключайте компьютер.'],
    shutdownBackup: ['Создание резервной копии', 'Не выключайте компьютер.'],
    saved: ['Всё сохранено', 'GULF POS закроется через мгновение.'],
  },
  fa: {
    starting: ['در حال راه‌اندازی GULF POS', 'در حال آماده‌سازی همه‌چیز…'],
    checking: ['در حال بررسی داده‌های شما', 'در حال بررسی پایگاه داده و حفظ سلامت آن…'],
    backingUp: ['در حال پشتیبان‌گیری', 'ذخیره یک نسخه امن پیش از شروع…'],
    services: ['در حال راه‌اندازی سرویس‌ها', 'تقریباً تمام شد…'],
    welcome: ['به GULF POS خوش آمدید', 'در حال باز کردن فضای کار شما…'],
    closing: ['در حال بستن GULF POS', 'در حال ذخیره داده‌های شما. لطفاً رایانه را خاموش نکنید.'],
    shutdownBackup: ['در حال پشتیبان‌گیری', 'لطفاً رایانه را خاموش نکنید.'],
    saved: ['همه‌چیز ذخیره شد', 'GULF POS تا لحظه‌ای دیگر بسته می‌شود.'],
  },
  ar: {
    starting: ['جارٍ تشغيل GULF POS', 'جارٍ تجهيز كل شيء…'],
    checking: ['جارٍ فحص بياناتك', 'جارٍ التحقق من قاعدة البيانات والحفاظ على سلامتها…'],
    backingUp: ['جارٍ النسخ الاحتياطي لبياناتك', 'جارٍ حفظ نسخة آمنة قبل البدء…'],
    services: ['جارٍ تشغيل الخدمات', 'اقتربنا من الانتهاء…'],
    welcome: ['مرحباً بك في GULF POS', 'جارٍ فتح مساحة عملك…'],
    closing: ['جارٍ إغلاق GULF POS', 'جارٍ حفظ بياناتك. يرجى عدم إيقاف تشغيل الكمبيوتر.'],
    shutdownBackup: ['جارٍ إنشاء نسخة احتياطية', 'يرجى عدم إيقاف تشغيل الكمبيوتر.'],
    saved: ['تم حفظ كل شيء', 'سيُغلق GULF POS بعد لحظات.'],
  },
  ur: {
    starting: ['GULF POS شروع ہو رہا ہے', 'سب کچھ تیار کیا جا رہا ہے…'],
    checking: ['آپ کا ڈیٹا چیک کیا جا رہا ہے', 'ڈیٹا بیس کی جانچ اور اسے درست رکھا جا رہا ہے…'],
    backingUp: [
      'آپ کے ڈیٹا کا بیک اپ لیا جا رہا ہے',
      'شروع کرنے سے پہلے محفوظ کاپی رکھی جا رہی ہے…',
    ],
    services: ['سروسز شروع ہو رہی ہیں', 'تقریباً مکمل…'],
    welcome: ['GULF POS میں خوش آمدید', 'آپ کا ورک اسپیس کھولا جا رہا ہے…'],
    closing: ['GULF POS بند ہو رہا ہے', 'آپ کا ڈیٹا محفوظ کیا جا رہا ہے۔ براہ کرم کمپیوٹر بند نہ کریں۔'],
    shutdownBackup: ['بیک اپ لیا جا رہا ہے', 'براہ کرم کمپیوٹر بند نہ کریں۔'],
    saved: ['سب کچھ محفوظ ہو گیا', 'GULF POS ابھی بند ہو جائے گا۔'],
  },
  ja: {
    starting: ['GULF POS を起動しています', 'すべて準備しています…'],
    checking: ['データを確認しています', 'データベースを検証し、正常な状態を保っています…'],
    backingUp: ['データをバックアップしています', '開始前に安全なコピーを保存しています…'],
    services: ['サービスを開始しています', 'もうすぐ完了します…'],
    welcome: ['GULF POS へようこそ', 'ワークスペースを開いています…'],
    closing: [
      'GULF POS を終了しています',
      'データを保存しています。コンピューターの電源を切らないでください。',
    ],
    shutdownBackup: ['バックアップ中', 'コンピューターの電源を切らないでください。'],
    saved: ['すべて保存しました', 'まもなく GULF POS を終了します。'],
  },
  zh: {
    starting: ['正在启动 GULF POS', '正在准备一切…'],
    checking: ['正在检查您的数据', '正在验证数据库并保持其健康…'],
    backingUp: ['正在备份您的数据', '开始前先保存一份安全副本…'],
    services: ['正在启动服务', '马上就好…'],
    welcome: ['欢迎使用 GULF POS', '正在打开您的工作区…'],
    closing: ['正在关闭 GULF POS', '正在保存您的数据。请勿关闭电脑。'],
    shutdownBackup: ['正在备份', '请勿关闭电脑。'],
    saved: ['全部已保存', 'GULF POS 即将关闭。'],
  },
  'zh-tw': {
    starting: ['正在啟動 GULF POS', '正在準備一切…'],
    checking: ['正在檢查您的資料', '正在驗證資料庫並維持其健康…'],
    backingUp: ['正在備份您的資料', '開始前先儲存一份安全副本…'],
    services: ['正在啟動服務', '即將完成…'],
    welcome: ['歡迎使用 GULF POS', '正在開啟您的工作區…'],
    closing: ['正在關閉 GULF POS', '正在儲存您的資料。請勿關閉電腦。'],
    shutdownBackup: ['正在備份', '請勿關閉電腦。'],
    saved: ['全部已儲存', 'GULF POS 即將關閉。'],
  },
  ko: {
    starting: ['GULF POS 시작 중', '모든 것을 준비하고 있습니다…'],
    checking: ['데이터 확인 중', '데이터베이스를 검증하고 정상 상태로 유지하고 있습니다…'],
    backingUp: ['데이터 백업 중', '시작하기 전에 안전한 사본을 저장하고 있습니다…'],
    services: ['서비스 시작 중', '거의 다 됐습니다…'],
    welcome: ['Flo에 오신 것을 환영합니다', '작업 공간을 여는 중…'],
    closing: ['GULF POS 종료 중', '데이터를 저장하고 있습니다. 컴퓨터를 끄지 마세요.'],
    shutdownBackup: ['백업 중', '컴퓨터를 끄지 마세요.'],
    saved: ['모두 저장되었습니다', '잠시 후 Flo가 종료됩니다.'],
  },
  id: {
    starting: ['Memulai GULF POS', 'Menyiapkan semuanya…'],
    checking: ['Memeriksa data Anda', 'Memverifikasi basis data dan menjaganya tetap sehat…'],
    backingUp: ['Mencadangkan data Anda', 'Menyimpan salinan aman sebelum Anda mulai…'],
    services: ['Memulai layanan', 'Hampir selesai…'],
    welcome: ['Selamat datang di GULF POS', 'Membuka ruang kerja Anda…'],
    closing: ['Menutup GULF POS', 'Menyimpan data Anda. Jangan matikan komputer.'],
    shutdownBackup: ['Membuat cadangan', 'Jangan matikan komputer.'],
    saved: ['Semua tersimpan', 'GULF POS akan segera menutup.'],
  },
  nl: {
    starting: ['GULF POS wordt gestart', 'Alles wordt klaargemaakt…'],
    checking: [
      'Je gegevens worden gecontroleerd',
      'De database wordt gecontroleerd en gezond gehouden…',
    ],
    backingUp: ['Back-up van je gegevens', 'Een veilige kopie wordt opgeslagen voordat je begint…'],
    services: ['Services worden gestart', 'Bijna klaar…'],
    welcome: ['Welkom bij GULF POS', 'Je werkruimte wordt geopend…'],
    closing: ['GULF POS wordt afgesloten', 'Je gegevens worden opgeslagen. Zet de computer niet uit.'],
    shutdownBackup: ['Back-up maken', 'Zet de computer niet uit.'],
    saved: ['Alles opgeslagen', 'GULF POS sluit zo af.'],
  },
  hi: {
    starting: ['GULF POS शुरू हो रहा है', 'सब कुछ तैयार किया जा रहा है…'],
    checking: ['आपका डेटा जाँचा जा रहा है', 'डेटाबेस की जाँच और उसे स्वस्थ रखा जा रहा है…'],
    backingUp: ['आपके डेटा का बैकअप लिया जा रहा है', 'शुरू करने से पहले एक सुरक्षित प्रति सहेजी जा रही है…'],
    services: ['सेवाएँ शुरू हो रही हैं', 'लगभग तैयार…'],
    welcome: ['GULF POS में आपका स्वागत है', 'आपका कार्यक्षेत्र खुल रहा है…'],
    closing: ['GULF POS बंद हो रहा है', 'आपका डेटा सहेजा जा रहा है। कृपया कंप्यूटर बंद न करें।'],
    shutdownBackup: ['बैकअप लिया जा रहा है', 'कृपया कंप्यूटर बंद न करें।'],
    saved: ['सब कुछ सहेज लिया गया', 'GULF POS कुछ ही क्षणों में बंद हो जाएगा।'],
  },
  bn: {
    starting: ['GULF POS শুরু হচ্ছে', 'সবকিছু প্রস্তুত করা হচ্ছে…'],
    checking: ['আপনার ডেটা পরীক্ষা করা হচ্ছে', 'ডেটাবেস যাচাই করে সুস্থ রাখা হচ্ছে…'],
    backingUp: ['আপনার ডেটার ব্যাকআপ নেওয়া হচ্ছে', 'শুরুর আগে একটি নিরাপদ কপি সংরক্ষণ করা হচ্ছে…'],
    services: ['সেবাগুলো চালু হচ্ছে', 'প্রায় শেষ…'],
    welcome: ['GULF POS-তে স্বাগতম', 'আপনার ওয়ার্কস্পেস খোলা হচ্ছে…'],
    closing: ['GULF POS বন্ধ হচ্ছে', 'আপনার ডেটা সংরক্ষণ করা হচ্ছে। দয়া করে কম্পিউটার বন্ধ করবেন না।'],
    shutdownBackup: ['ব্যাকআপ নেওয়া হচ্ছে', 'দয়া করে কম্পিউটার বন্ধ করবেন না।'],
    saved: ['সবকিছু সংরক্ষিত হয়েছে', 'GULF POS কিছুক্ষণের মধ্যে বন্ধ হবে।'],
  },
  sq: {
    starting: ['GULF POS po niset', 'Po përgatitet gjithçka…'],
    checking: [
      'Po kontrollohen të dhënat tuaja',
      'Po verifikohet baza e të dhënave dhe po mbahet në gjendje të mirë…',
    ],
    backingUp: ['Po bëhet kopja rezervë', 'Po ruhet një kopje e sigurt përpara se të filloni…'],
    services: ['Po nisen shërbimet', 'Pothuajse gati…'],
    welcome: ['Mirë se vini në GULF POS', 'Po hapet hapësira juaj e punës…'],
    closing: ['GULF POS po mbyllet', 'Po ruhen të dhënat tuaja. Mos e fikni kompjuterin.'],
    shutdownBackup: ['Po bëhet kopja rezervë', 'Mos e fikni kompjuterin.'],
    saved: ['Gjithçka u ruajt', 'GULF POS do të mbyllet pas pak.'],
  },
  vi: {
    starting: ['Đang khởi động GULF POS', 'Đang chuẩn bị mọi thứ…'],
    checking: [
      'Đang kiểm tra dữ liệu của bạn',
      'Đang xác minh cơ sở dữ liệu và giữ cho nó ổn định…',
    ],
    backingUp: ['Đang sao lưu dữ liệu của bạn', 'Đang lưu một bản sao an toàn trước khi bắt đầu…'],
    services: ['Đang khởi động dịch vụ', 'Sắp xong rồi…'],
    welcome: ['Chào mừng đến với GULF POS', 'Đang mở không gian làm việc của bạn…'],
    closing: ['Đang đóng GULF POS', 'Đang lưu dữ liệu của bạn. Vui lòng không tắt máy tính.'],
    shutdownBackup: ['Đang sao lưu', 'Vui lòng không tắt máy tính.'],
    saved: ['Đã lưu tất cả', 'GULF POS sẽ đóng trong giây lát.'],
  },
  ne: {
    starting: ['GULF POS सुरु हुँदैछ', 'सबै कुरा तयार गरिँदैछ…'],
    checking: ['तपाईंको डाटा जाँच गरिँदैछ', 'डाटाबेस प्रमाणित गरी स्वस्थ राखिँदैछ…'],
    backingUp: ['तपाईंको डाटाको ब्याकअप लिइँदैछ', 'सुरु गर्नु अघि सुरक्षित प्रति सुरक्षित गरिँदैछ…'],
    services: ['सेवाहरू सुरु हुँदैछन्', 'लगभग सकियो…'],
    welcome: ['GULF POS मा स्वागत छ', 'तपाईंको कार्यक्षेत्र खोलिँदैछ…'],
    closing: ['GULF POS बन्द हुँदैछ', 'तपाईंको डाटा सुरक्षित गरिँदैछ। कृपया कम्प्युटर बन्द नगर्नुहोस्।'],
    shutdownBackup: ['ब्याकअप लिइँदैछ', 'कृपया कम्प्युटर बन्द नगर्नुहोस्।'],
    saved: ['सबै सुरक्षित भयो', 'GULF POS केही क्षणमै बन्द हुनेछ।'],
  },
  ha: {
    starting: ['Ana fara GULF POS', 'Ana shirya komai…'],
    checking: ['Ana duba bayananka', "Ana tabbatar da ma'adanar bayanai tare da kiyaye lafiyarta…"],
    backingUp: ['Ana ajiyar bayananka', 'Ana adana kwafi mai aminci kafin ka fara…'],
    services: ['Ana fara ayyuka', 'An kusa kammalawa…'],
    welcome: ['Barka da zuwa GULF POS', 'Ana buɗe wurin aikinka…'],
    closing: ['Ana rufe GULF POS', 'Ana adana bayananka. Don Allah kada ka kashe kwamfutar.'],
    shutdownBackup: ['Ana yin ajiyar bayanai', 'Don Allah kada ka kashe kwamfutar.'],
    saved: ['An adana komai', 'GULF POS zai rufe nan take.'],
  },
  jv: {
    starting: ['Miwiti GULF POS', 'Nyiapake kabeh…'],
    checking: ['Mriksa data sampeyan', 'Mriksa basis data lan njaga supaya tetep sehat…'],
    backingUp: [
      'Nyadhangake data sampeyan',
      'Nyimpen salinan sing aman sadurunge sampeyan miwiti…',
    ],
    services: ['Miwiti layanan', 'Meh rampung…'],
    welcome: ['Sugeng rawuh ing GULF POS', 'Mbukak ruang kerja sampeyan…'],
    closing: ['Nutup GULF POS', 'Nyimpen data sampeyan. Aja mateni komputer.'],
    shutdownBackup: ['Nggawe cadhangan', 'Aja mateni komputer.'],
    saved: ['Kabeh wis kasimpen', 'GULF POS bakal enggal ditutup.'],
  },
  mr: {
    starting: ['GULF POS सुरू होत आहे', 'सर्व काही तयार केले जात आहे…'],
    checking: ['तुमचा डेटा तपासला जात आहे', 'डेटाबेसची पडताळणी करून तो सुस्थितीत ठेवला जात आहे…'],
    backingUp: ['तुमच्या डेटाचा बॅकअप घेतला जात आहे', 'सुरुवात करण्यापूर्वी सुरक्षित प्रत जतन केली जात आहे…'],
    services: ['सेवा सुरू होत आहेत', 'जवळजवळ तयार…'],
    welcome: ['GULF POS मध्ये तुमचे स्वागत आहे', 'तुमची कार्यजागा उघडली जात आहे…'],
    closing: ['GULF POS बंद होत आहे', 'तुमचा डेटा जतन केला जात आहे. कृपया संगणक बंद करू नका.'],
    shutdownBackup: ['बॅकअप घेतला जात आहे', 'कृपया संगणक बंद करू नका.'],
    saved: ['सर्व जतन झाले', 'GULF POS काही क्षणात बंद होईल.'],
  },
  sw: {
    starting: ['Inaanzisha GULF POS', 'Inaandaa kila kitu…'],
    checking: ['Inakagua data yako', 'Inathibitisha hifadhidata na kuiweka salama…'],
    backingUp: ['Inahifadhi nakala ya data yako', 'Inahifadhi nakala salama kabla ya kuanza…'],
    services: ['Inaanzisha huduma', 'Karibu tayari…'],
    welcome: ['Karibu kwenye GULF POS', 'Inafungua nafasi yako ya kazi…'],
    closing: ['Inafunga GULF POS', 'Inahifadhi data yako. Tafadhali usizime kompyuta.'],
    shutdownBackup: ['Inachukua nakala rudufu', 'Tafadhali usizime kompyuta.'],
    saved: ['Kila kitu kimehifadhiwa', 'GULF POS itafungwa hivi punde.'],
  },
  pa: {
    starting: ['GULF POS ਸ਼ੁਰੂ ਹੋ ਰਿਹਾ ਹੈ', 'ਸਭ ਕੁਝ ਤਿਆਰ ਕੀਤਾ ਜਾ ਰਿਹਾ ਹੈ…'],
    checking: ['ਤੁਹਾਡੇ ਡਾਟਾ ਦੀ ਜਾਂਚ ਕੀਤੀ ਜਾ ਰਹੀ ਹੈ', 'ਡਾਟਾਬੇਸ ਦੀ ਪੁਸ਼ਟੀ ਕਰਕੇ ਇਸ ਨੂੰ ਤੰਦਰੁਸਤ ਰੱਖਿਆ ਜਾ ਰਿਹਾ ਹੈ…'],
    backingUp: ['ਤੁਹਾਡੇ ਡਾਟਾ ਦਾ ਬੈਕਅੱਪ ਲਿਆ ਜਾ ਰਿਹਾ ਹੈ', 'ਸ਼ੁਰੂ ਕਰਨ ਤੋਂ ਪਹਿਲਾਂ ਇੱਕ ਸੁਰੱਖਿਅਤ ਕਾਪੀ ਸੰਭਾਲੀ ਜਾ ਰਹੀ ਹੈ…'],
    services: ['ਸੇਵਾਵਾਂ ਸ਼ੁਰੂ ਹੋ ਰਹੀਆਂ ਹਨ', 'ਲਗਭਗ ਤਿਆਰ…'],
    welcome: ['GULF POS ਵਿੱਚ ਤੁਹਾਡਾ ਸੁਆਗਤ ਹੈ', 'ਤੁਹਾਡਾ ਵਰਕਸਪੇਸ ਖੋਲ੍ਹਿਆ ਜਾ ਰਿਹਾ ਹੈ…'],
    closing: ['GULF POS ਬੰਦ ਹੋ ਰਿਹਾ ਹੈ', 'ਤੁਹਾਡਾ ਡਾਟਾ ਸੰਭਾਲਿਆ ਜਾ ਰਿਹਾ ਹੈ। ਕਿਰਪਾ ਕਰਕੇ ਕੰਪਿਊਟਰ ਬੰਦ ਨਾ ਕਰੋ।'],
    shutdownBackup: ['ਬੈਕਅੱਪ ਲਿਆ ਜਾ ਰਿਹਾ ਹੈ', 'ਕਿਰਪਾ ਕਰਕੇ ਕੰਪਿਊਟਰ ਬੰਦ ਨਾ ਕਰੋ।'],
    saved: ['ਸਭ ਕੁਝ ਸੰਭਾਲ ਲਿਆ ਗਿਆ', 'GULF POS ਕੁਝ ਹੀ ਪਲਾਂ ਵਿੱਚ ਬੰਦ ਹੋ ਜਾਵੇਗਾ।'],
  },
  te: {
    starting: ['GULF POS ప్రారంభమవుతోంది', 'అన్నీ సిద్ధం చేస్తున్నాము…'],
    checking: ['మీ డేటా తనిఖీ చేయబడుతోంది', 'డేటాబేస్ ధృవీకరించి ఆరోగ్యంగా ఉంచుతున్నాము…'],
    backingUp: ['మీ డేటా బ్యాకప్ చేయబడుతోంది', 'ప్రారంభించే ముందు సురక్షిత కాపీని సేవ్ చేస్తున్నాము…'],
    services: ['సేవలు ప్రారంభమవుతున్నాయి', 'దాదాపు పూర్తయింది…'],
    welcome: ['GULF POS కు స్వాగతం', 'మీ వర్క్ స్పేస్ తెరవబడుతోంది…'],
    closing: ['GULF POS మూసివేయబడుతోంది', 'మీ డేటా సేవ్ చేయబడుతోంది. దయచేసి కంప్యూటర్ ఆఫ్ చేయవద్దు.'],
    shutdownBackup: ['బ్యాకప్ తీసుకుంటోంది', 'దయచేసి కంప్యూటర్ ఆఫ్ చేయవద్దు.'],
    saved: ['అన్నీ సేవ్ చేయబడ్డాయి', 'GULF POS కొద్ది క్షణాల్లో మూసివేయబడుతుంది.'],
  },
  ta: {
    starting: ['GULF POS தொடங்குகிறது', 'அனைத்தையும் தயார்ப்படுத்துகிறது…'],
    checking: ['உங்கள் தரவு சரிபார்க்கப்படுகிறது', 'தரவுத்தளம் சரிபார்க்கப்பட்டு பாதுகாப்பாக வைக்கப்படுகிறது…'],
    backingUp: [
      'உங்கள் தரவு காப்புப்பிரதி எடுக்கப்படுகிறது',
      'தொடங்குவதற்கு முன் பாதுகாப்பான நகல் சேமிக்கப்படுகிறது…',
    ],
    services: ['சேவைகள் தொடங்குகின்றன', 'கிட்டத்தட்ட தயார்…'],
    welcome: ['GULF POS-க்கு வரவேற்கிறோம்', 'உங்கள் பணியிடம் திறக்கப்படுகிறது…'],
    closing: ['GULF POS மூடப்படுகிறது', 'உங்கள் தரவு சேமிக்கப்படுகிறது. கணினியை அணைக்க வேண்டாம்.'],
    shutdownBackup: ['காப்புப்பிரதி எடுக்கப்படுகிறது', 'கணினியை அணைக்க வேண்டாம்.'],
    saved: ['அனைத்தும் சேமிக்கப்பட்டன', 'GULF POS சில நொடிகளில் மூடப்படும்.'],
  },
  uk: {
    starting: ['Запуск GULF POS', 'Підготовка всього необхідного…'],
    checking: ['Перевірка даних', 'Перевіряємо базу даних і підтримуємо її в порядку…'],
    backingUp: ['Резервне копіювання даних', 'Зберігаємо безпечну копію перед початком роботи…'],
    services: ['Запуск служб', 'Майже готово…'],
    welcome: ['Ласкаво просимо до GULF POS', 'Відкриваємо робочий простір…'],
    closing: ['Закриття GULF POS', 'Зберігаємо ваші дані. Будь ласка, не вимикайте комп’ютер.'],
    shutdownBackup: ['Створення резервної копії', 'Будь ласка, не вимикайте комп’ютер.'],
    saved: ['Усе збережено', 'GULF POS закриється за мить.'],
  },
};

export const RTL_STATUS_LANGUAGES: ReadonlySet<string> = new Set(['ar', 'fa', 'ur']);

export const STATUS_LANGUAGES: readonly string[] = Object.keys(TABLES);

/** Maps a store language or OS locale tag (en-US, zh-TW, fil-PH) to a language with messages. */
export function resolveStatusLanguage(tag: string | null | undefined): string {
  const normalized = String(tag ?? '')
    .toLowerCase()
    .replace('_', '-');
  if (TABLES[normalized]) return normalized;
  if (normalized.startsWith('zh')) {
    return /tw|hk|mo|hant/.test(normalized) ? 'zh-tw' : 'zh';
  }
  const base = normalized.split('-')[0];
  if (base === 'tl') return 'fil';
  return TABLES[base] ? base : 'en';
}

export function getStatusMessage(key: StatusKey, language: string): StatusMessage {
  return (TABLES[language] ?? en)[key];
}
