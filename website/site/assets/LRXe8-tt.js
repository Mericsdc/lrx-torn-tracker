'use strict';
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const LANG_KEY = 'lrxe8-locale';
  const GH = 'https://github.com/Mericsdc/lrx-torn-tracker';
  const SHOT_VERSION = '1.6.30';

  /* ---------- Turkish text (English lives in the HTML) ---------- */
  const TR = {
    downloadMac: "macOS için indir",
    comingSoon: "Yakında",
    shotCountries: "Ülke kartları",
    capOverview: "Daraltılmış kenar çubuğu ve arama yapılabilen widget kataloğuyla Genel Bakış ızgarasını düzenle. Barların dolum sayaçlarını diğer geri sayımlarla birlikte gör.",
    skip: 'İçeriğe geç', navScreens: 'Uygulama', navFeatures: 'Özellikler', navRules: 'Torn kuralları', navCredits: 'Teşekkürler', navReleases: 'Sürüm notları', navDownload: 'İndir',
    getIt: 'İndir', menu: 'Menü',
    heroTitle: 'Torn günün tek ekranda.',
    heroSub: "Özelleştirilebilir widget’lar, savaş ve faction istihbaratı, seyahat planlama ve sekmelerde Torn. <b>Limited Access API anahtarın</b> Windows bilgisayarında şifreli saklanır.",
    download: 'Windows için indir', factFree: 'Ücretsiz', factEnTr: 'English · Türkçe', development: 'Geliştirme',
    screensEyebrow: 'Uygulamanın içi', screensTitle: 'Torn nasıl oynanıyorsa öyle yapıldı.', screensLead: 'Uygulamadan gerçek ekranlar, örnek verilerle. Aralarında geçiş yap.',
    shotOverview: 'Genel bakış', shotWar: "Savaş ve faction", shotTravel: "Kalkış kadranı", shotSettings: 'Torn yardımcıları', shotLogin: 'Giriş',
    featEyebrow: 'Özellikler', featTitle: 'Daha az uğraş. Daha çok Torn.',
    f1t: "Özelleştirilebilir Genel Bakış", f1d: "Widget ekle, kaldır ve sırasını değiştir. Enerji ve sinirin sonraki dolumunu ve tamamen dolmasına kalan süreyi drug, booster, medical, eğitim ve gün sıfırlama sayaçlarıyla birlikte gör.",
    f2t: "Savaş ve Faction İstihbaratı", f2d: "Ranked War Payout Planner ile ödül dağılımını planla, Fair Fight hedeflerini karşılaştır, Faction Travel Radar ile üye uçuşlarını izle ve üyelerin grafiklerini incele.",
    f3t: "Seyahat ve Kalkış Planlama", f3d: "Bayrak arka planlı ülke kartlarında kâr ve stok yenilenmelerini karşılaştır. 48 saatlik stok ve fiyat geçmişini incele, 24 saatlik Kalkış Planlayıcı ve TCT kadranıyla uçuşlarını planla.",
    f4t: "Sekmelerde Torn", f4d: "Yerleşik Torn sekmelerine daha çok alan açmak için kenar çubuğunu daralt. İsteğe bağlı araçlar arasında TornTools, FF Scouter V2, TornW3B, OpenMarket, OC min CPR ve Torn Auction Finder var.",
    f5t: "Sadece gösteren yardımcılar", f5d: "Bazaar’da rakip ilanlardan %1, %5 veya %10 daha düşük fiyat önerileri al, profillerde çalışma stat’larını gör, Auction Finder sonuçlarını filtrele ve istersen sohbet anahtar kelimelerini vurgula. İşlemleri Torn’da sen onaylarsın.",
    f6t: "Finans ve Diğer Araçlar", f6d: "Finans ve varlıklarını incele, borsa fiyat uyarıları ayarla, Şirket Yöneticisi’ni, Takas Yöneticisi’ni veya Envanter’i aç. Komut Paleti (Ctrl+K) ile Crime Hub, Meritler ve rehberlere ulaş.",
    premiumNote: "<b>Premium isteğe bağlıdır.</b> Oyun içi Xanax ile ödenir ve gelişmiş çalışma alanları ile düzen seçenekleri ekler.",
    rulesEyebrow: 'Torn kuralları', rulesTitle: 'Kurallara uyar. Her düğmeye sen basarsın.',
    r1t: "Kayıtlı anahtarın şifrelenir", r1d: "Windows uygulaması Limited Access API anahtarını yerelde Windows DPAPI ile şifreler. Anahtar Torn API ve FFScouter ile kullanılır. Premium bağlantısı açıkken (varsayılan) Torn kimliğini doğrulamak için lrxe8.com’a da gönderilir ve orada saklanmaz.",
    r2t: 'Sadece gösterir', r2d: 'Yardımcılar senin yerine asla tıklamaz, saldırmaz, satın almaz ya da bir şey göndermez. Sayfaya yalnızca bilgi eklerler.',
    r3t: 'Sadece baktığın sekme', r3d: "Yardımcılar etkin Torn sekmesinde bilgi gösterir. Bazıları belgelenmiş API’lerini veya veri kaynaklarını kullanır.",
    r4t: 'Her şeye bir düğme', r4d: 'Her yardımcı, eklenti ve bağlantı Ayarlar\'dan kapatılabilir.',
    credEyebrow: 'Teşekkürler', credTitle: 'İyi araçlar. Arkalarında harika insanlar.', credLead: 'Emekleriyle bunu mümkün kılan oyunculara teşekkürler.',
    prev: 'Önceki', next: 'Sonraki', profile: 'Torn profilini gör',
    credNote: `Bağımsız projeler, teşekkürle anılır. Herhangi bir onay ima edilmez ve lisansları geçerliliğini korur. <a href="${GH}/blob/main/userscripts/NOTICE.txt" rel="noopener">Üçüncü taraf bildirimleri</a>`,
    relEyebrow: 'Sürüm notları', relTitle: 'Sürüm sürüm neler değişti.', relLead: 'Güncellemeler uygulamanın içinden kurulur. Key\'in, ayarların ve verilerin yerinde kalır.',
    relLatest: 'En yeni',
    rel30t: "Üyelik ve Genel Bakış widget’ları",
    rel30: "<li>HTTPS sertifika hatasında Üyelik ve Premium, Windows sertifika doğrulamasıyla yeniden deneyebilir. Üyelik ekranı sertifika hatasını açıkça gösterir. Eski bir istek artık başarılı bir yenilemenin sonucunu ezemez.</li>"
      + "<li>Genel Bakış ızgarası kenar çubuğu ve widget ekleme paneli açıkken mevcut alana uyum sağlar. Üç sütun sığdığında S, M ve L farklı genişlikler kullanır. Orta boy profil dar ekranda ayrıntıları korur, geniş sayaç şeridi satırı doldurur.</li>",
    rel29t: "Windows kurulum dosyası ve Üyelik bağlantısı",
    rel29: "<li><b>LRX-Torn-Tracker-Setup.exe</b>, taşınabilir ZIP paketlerinin yerini aldı. EN/TR kurulum sihirbazı yönetici izni istemeden kullanıcı hesabına kurulur, Başlat Menüsü ve isteğe bağlı Masaüstü kısayolu oluşturur. Yükseltmede açık kopyayı kapatır. Kaldırırken silmeyi seçmediğin sürece şifreli anahtar, ayarlar ve geçmiş korunur.</li>"
      + "<li>Uygulama içi güncellemeler ayrı bir <code>updates</code> kanalından alınır. v1.6.29, önceki sürümlerin otomatik geçişi için eski güncelleyici dosyalarını son kez içerir.</li>"
      + "<li>Sorunlu IPv6 yönlendirmesi, sistem proxy’si, özel DNS-over-HTTPS veya antivirüs HTTPS incelemesi olan Windows ağlarında Üyelik bağlantısı iyileştirildi. IPv4 önceliği ve Chromium ağ yığınına geçiş kullanılır, elle yenileme hemen yeniden dener ve <code>startup.log</code> anahtar içermeyen tanı kodları yazar.</li>",
    rel28t: "Torn Auction Finder ve Windows simgesi",
    rel28: "<li>WinterValor [3945658] tarafından geliştirilen <b>Torn Auction Finder 1.1.0</b> eklendi. Auction House’da eşya, kategori, satıcı, bonus, stat veya teklife göre filtrele, sırala ve açık artırmayı aç. Yardımcı kayıtlı API anahtarını kullanır. Teklifi oyuncu verir.</li>"
      + "<li>Windows çalıştırılabilir dosyasının simgesi düzeltildi. Bu sürümün ZIP dosyası düzeltilmiş TornTracker.exe dosyasını içerir.</li>"
      + "<li>Items ekipman görünümü, TornTools izin düzeltmesi ve Recruiting ile Planning için OC min CPR yardımcısı bu sürüme dahil.</li>",
    rel27t: "Items ekipman görünümü",
    rel27: "<li>Items sayfası, envanter ve ekipman isteklerinde Torn’un verdiği oturum belirtecini korur. Oturum koruması geçerli belirteci eski bir çerezle değiştirmediği için ekipman yuvaları boş kalmaz.</li>",
    rel26t: "OC min CPR ve TornTools düzeltmeleri",
    rel26: "<li>Torn OC min CPR, Recruiting ve Planning sekmelerinde her rolün asgari kontrol noktası başarı oranını gösterir. Faction eşikleri alınamazsa yerleşik eşikler görünür kalır. Geçici bağlantı hatası sayfa açıkken toparlanabilir.</li>"
      + "<li>TornTools’un bildirdiği harici servisler için izin hatası düzeltildi. Windows eski dosyaları kilitlemiş olsa bile uyumluluk katmanı mevcut kurulumlarda çevrimdışı güncellenebilir.</li>",
    rel25t: "İlk bağlantı hatasında sayaçlar",
    rel25: "<li>Genel Bakış, ilk bağlantı başarısız olduğunda alınamayan sayaç değerlerini boş bırakır. Dil değiştirildiğinde yeniden deneme düğmesi görünür kalır ve yükleniyor göstergesi geri gelmez.</li>"
      + "<li>v1.6.24’teki uyumlu kenar çubuğu ve Torn ile Premium bağlantı toparlama değişiklikleri dahil.</li>",
    rel24t: "Uyumlu kenar çubuğu ve veri yenileme",
    rel24: "<li>Kenar çubuğu pencerenin genişliğine ve yüksekliğine uyum sağlar. Kaydırma çubuğu gizlense de kaydırma ve klavye ile tüm menü öğelerine ulaşılabilir.</li>"
      + "<li>Genel Bakış oyuncu verisini geldiği anda gösterir, eğitim adlarını arka planda yükler ve çakışan yenilemeleri birleştirir. Zaman aşımında son veriyi korur veya yeniden deneme sunar.</li>"
      + "<li>Premium yenileme sırasında üyelik bilgilerini gösterir. İlk bağlantı hatasında yeniden deneme sunar. Servis kontrolü daha erken sonlanır ve başarısız isteği hemen tekrarlamaz.</li>",
    rel23t: "Daraltılabilir menü ve widget kataloğu",
    rel23: "<li>Sol menü masaüstünde simge şeridine daraltılır ve tercih hatırlanır. Azaltılmış hareket ayarı desteklenir. Dar pencerede düğme gezinme satırını açıp kapatır.</li>"
      + "<li>Genel Bakış widget kataloğunda ara veya erişime göre filtrele. Ücretsiz düzene cüzdan ve kasa, açık takaslar, aktif spor salonu, ilaç envanteri ve kuşanılan ekipman eklenebilir.</li>"
      + "<li>Premium, üyelik durumunu, araçları, ödeme geçmişini ve gizlilik kontrollerini bir araya getirir. Süre seçerek maliyet ve bitiş tarihini gör. Transfer yönergeleri işlem yapabilen canlı servis bağlıyken görünür.</li>"
      + "<li>Premium hesap değişiminden kalan yanıtları yok sayar ve Faction Hub silme taleplerinin gerçek sonucunu bildirir. Tanıtım kartlarını gizlemek üyeliğin sağladığı widget erişimini kaldırmaz.</li>"
      + "<li>Bazaar, Manage ve Add items ekranlarında en ucuz rakip ilandan %1, %5 veya %10 daha düşük fiyat önerir. Fiyatı Torn’da sen onaylarsın.</li>",
    rel22t: "Şirket, takas ve Genel Bakış araçları",
    rel22: "<li><b>Şirket Yöneticisi.</b> 1,5 günden az stoğu kalan ürünleri, son iki günlük gelir değişimini, verim eşiklerini ve şirket haberlerindeki son eğitimleri gör. Haftalık geliri aynı tür ve yıldızdaki şirketlerle karşılaştır.</li>"
      + "<li><b>Bazaar ve Piyasa.</b> Eşya kimliğiyle resmî Item Market’in ilk 20 ilanını, fiyatlarını, miktarlarını ve varyantlarını gör. Alış, satış ve ücret bilgileriyle net gelir ve kârı hesapla.</li>"
      + "<li><b>Takas Yöneticisi.</b> Açık ve tamamlanan takasları incele, kimliğe göre ara, makbuzu kopyala. Nakit önizlemesi dolar, yüzde ve k/m/b tutarlarını, ayrıca asgari cüzdan bakiyesini destekler.</li>"
      + "<li><b>Faction İstihbaratı.</b> Tools ve uygun Genel Bakış düzenlerindeki Faction Balance widget’ında kişisel faction paranı ve puanlarını gör. Chain görünümü bir sonraki ulaşılabilir bonusu ve kalan vuruşları gösterir.</li>"
      + "<li><b>Spor ve antrenman.</b> Aktif salonunu ve Strength, Defense, Speed ve Dexterity için en iyi açık salonları, çarpanları ve eşitlikleriyle karşılaştır.</li>"
      + "<li><b>Komut Paleti.</b> Ctrl+K veya Alt+K ile Tracker sayfalarını ve Torn adreslerini ara. Oklarla seç, Enter ile aç, Esc ile kapat veya hesap yapmak için <code>=</code> ile başla.</li>"
      + "<li><b>Envanter.</b> Torn’un 25 eşya kategorisinde 20’şer kayıt gezin. Adetleri, kuşanılmış ve faction’a ait eşya işaretlerini ve Torn envanter bağlantısını gör.</li>"
      + "<li><b>Canlı durum ve sayaçlar.</b> Enerji ve sinir dolu değilken sıradaki ve tam dolum süreleri görünür. Bar değeri API onayıyla güncellenir. Genel Bakış, drug, eğitim, günlük sıfırlama, booster, medical ve seyahatte iniş sayaçlarını da gösterir.</li>"
      + "<li><b>Sohbet.</b> Tools’dan çok satırlı taslak kopyala. İsteğe bağlı anahtar kelime vurgusu varsayılan olarak kapalıdır. Pencere odağı kaybolduğunda, sekme değiştiğinde veya özellik kapatıldığında vurgular temizlenir.</li>"
      + "<li><b>Silahlar ve kasa.</b> Kuşanılan ekipmanı, varsa nadirliğini ve bonuslarını, kişisel kasa ve cüzdan bakiyelerini gör. Hesaplayıcılar önizlemedir; takas, eşya kullanımı, ekipman, transfer ve mesaj işlemlerini Torn’da oyuncu yapar.</li>",
    rel21t: 'Ülke Kartları için bayrak arka planları',
    rel21: '<li><b>Seyahat Kârı › Ülke Kartları</b> bölümündeki 11 ülkenin tamamına çevrimdışı vektörel SVG bayrak arka planları eklendi (resmî Hawaii eyalet bayrağı, Meksika ve Cayman Adaları armaları dahil).</li>'
      + '<li>Çift eksenli gradyan maskeleme ve okunabilirlik ayarlarıyla bayraklar 5 temanın tamamına doğal biçimde uyum sağlıyor; animasyon kapatma ayarına uyuyor.</li>',
    rel20t: 'Travel, Faction ve Borsa düzeltmeleri',
    rel20: '<li>Tetiklenen <b>fiyat uyarısı</b> artık Borsa sayfasını bozmuyor. <b>TCT</b> yazan seyahat saatleri yeniden Torn saati, <b>Planıma ekle</b> rotayı gerçekten 24s planlayıcıya ekliyor ve <b>Ülkeye göre</b> ayrı bir görünüm.</li>'
      + '<li><b>Üye seyahat kaydı</b> her uçuşu ülkesiyle tutuyor; Üyeler tablosu ve Genel Bakış radar widget\'ı yine varış yeri ve süresini gösteriyor. Yazdığın notlar yenilemede silinmiyor.</li>'
      + '<li>30g ve 90g sütunları gerçekte kaç günlük veri olduğunu gösteriyor, Torn kesintileri artık izin eksikliği gibi gösterilmiyor ve etiketler İngilizce ve Türkçe doğru okunuyor.</li>',
    rel19t: 'Seyahat çalışma alanı ve Faction üye grafikleri',
    rel19: '<li>Seyahat Kârı\'na <b>Eşyaya göre / Ülkeye göre / Seyahat ROI</b> görünümleri, ülke kartları, stok ve fiyat geçmişi grafiği, destinasyon tablosu ve zaman çizelgesinin yanında <b>24s kalkış kadranı</b> eklendi.</li>'
      + '<li>Faction\'a kişisel grafikli <b>Üyeler</b> tablosu ile <b>Stats, Faction Gym, Banka, Başvurular, Transfers</b> ve <b>Alliance &amp; Graffiti</b> sekmeleri eklendi.</li>'
      + '<li>Genel Bakış için dokuz yeni <b>Faction ve Seyahat widget\'ı</b>.</li>',
    rel18t:'Faction Travel Radar, 24s Aktivite grafiği, Fiyat Uyarıları ve Operasyon Ekranı',
    rel18: '<li><b>Faction › Travel Radar</b> (Ücretsiz) eklendi: ortak 2 dakikalık roster önbelleği, ayrık aktivite/sağlık eksenleri, geçiş tabanlı ETA penceresi, tıklanabilir Gidiş/Yurt dışı/Dönüş filtreleri ve Ülke → Seyahat Kârı bağlantıları.</li>'
      + '<li>Kesinti boşluklarını gösteren <b>24s TCT Aktivite adım çizgisi grafiği</b>, <b>Borsa fiyat eşiği uyarıları</b> ve <b>iki serili Savaş skor çubuğu</b> eklendi.</li>'
      + '<li>Ayarlar › Genel altına <b>Kontrol ve Operasyon Ekranı</b> (Torn/YATA/Prometheus sağlığı, maskeli anahtar, toplama ve bildirim kuyruğu) ile ayrı SQLite tabanlı <b>Ortak Faction Hub</b> ve Takım Planı altyapısı eklendi.</li>',
    rel17t: 'Varlıklar: paran hangi eşyalarda duruyor',
    rel17: '<li>Finans › Networth\'e <b>Varlıklar</b> kartı eklendi: paranın hangi eşyalarda durduğunu gösterir (envanter, Bazaar, Display Case, Item Market ve hisseler), en büyük eşya ve payıyla.</li>'
      + '<li><b>Değer | Değişim</b> anahtarı her eşyanın değişimini <b>fiyat etkisi</b> (Torn piyasa değeri oynadı) ve <b>alım / satım</b> olarak ayırır; 1G\'den 1Y\'ye kadar, networth\'e bağlı. Ekstra Torn isteği yok.</li>'
      + '<li>Pencere küçültülüp geri açıldığında Torn sekmesi tam boyutunda kalır; Kalkış Planlayıcı etiketleri artık üst üste binmiyor.</li>',
    rel16t: 'Kalkış Planlayıcı, Borsa, Faction Intel ve Attack düzeltmesi',
    rel16: '<li>Ranked War <b>Attack</b> düğmesi (ve Merit Rehberi bağlantıları) Torn\'un <code>page.php</code> adresine güncellendi; artık eski endpoint hatası alınmıyor.</li>'
      + '<li>Eşyası eksik OC satırına, rozetine veya bildirimine tıklandığında doğrudan Torn <b>Faction Armory → Utilities</b> sayfası açılır.</li>'
      + '<li>Seyahat Kârı sayfasına canlı geri sayımlı <b>Kalkış Planlayıcı</b> ve etkileşimli 24 saatlik zaman çizelgesi eklendi.</li>'
      + '<li>Yeni <b>Borsa</b> sayfası (canlı blok ROI %, portföy K/Z, 30g aralık), <b>Ranked War Ödeme Planlayıcı</b> (hazır Banka linki &amp; CSV), <b>Şirket Pozisyon Optimizasyonu</b> ve <b>Faction Intel</b> sekmeleri (7×24 aktivite ısı haritası, armory geçmişi, chain ve yükseltme simülatörü).</li>',
    rel15t: 'Şifreli key\'ler ve daha sade Genel Bakış',
    rel15: '<li>Kayıtlı API key\'lerin Windows DPAPI ile şifreli saklanıyor; yalnızca bu bilgisayardaki Windows hesabın okuyabilir. Önceden kaydettiğin key\'ler ilk açılışta şifrelenir.</li>'
      + '<li><b>Canlı sayaçlar</b> şeridi sadeleşti: LIVE rozeti yok, her sayaç kendi kutucuğunda.</li>'
      + '<li>Uçarken yolculuk yalnızca <b>Status</b>\'ta görünür; iniş geri sayımı ve TCT iniş saatiyle.</li>'
      + '<li>Güvenlik düzeltmeleri: Torn sekmeleri bilgisayarındaki yerel adresleri açamaz, yardımcılar yalnızca gereken istekleri yapar, TornTools paketleri daha sıkı denetlenir.</li>',
    rel14t: 'Yeni Genel Bakış ve yenilenen sayfalar',
    rel14: '<li>Genel Bakış artık sürükleyip ekleyip çıkarabildiğin kartlardan oluşuyor. Ayarlar\'da <b>Genel Bakış düzeni</b> kapatılırsa eski ekran geri gelir.</li>'
      + '<li><b>Canlı sayaçlar</b> şeridi ilaç bekleme süreni, eğitimini ve 18:00 TCT gün dönümünü tek satırda gösterir.</li>'
      + '<li>15. seviyenin altındakiler için yeni <b>Başlangıç Rehberi</b>, 15\'ten itibaren Araçlar\'da <b>Happy jump</b> rehberi.</li>'
      + '<li>Networth ve Gelir Tablosu artık tek bir <b>Finans</b> sayfası.</li>'
      + '<li>Stock Status, Employees, Merit Tracker, Gym &amp; Stats, Premium ve Temalar yenilendi.</li>'
      + '<li>Yalnızca gösteren yeni Torn yardımcıları: OpenMarket etiketleri, Bazaar −$1 fiyat düğmesi ve profillerde çalışma istatistikleri.</li>'
      + '<li>Chrome üzerinden Google ile giriş artık Torn\'un "Wrong rfcv token" demesine yol açmıyor.</li>',
    rel13t: 'Daha güvenli güncellemeler ve eklentiler',
    rel13: '<li>Yarıda kalan bir güncelleme önceki sürümü kendiliğinden geri yükler.</li>'
      + '<li>TornTools yalnızca paketi TornTools\'un kendi imzasını taşıyorsa kurulur; Chrome da böyle denetler.</li>'
      + '<li>Kendi kendine sürekli sayfa değiştiren Torn sekmesi, sen sayfaya tıklayana kadar durdurulur. Bunun kendi ayarı var.</li>'
      + '<li>Bugün Xanax yalnızca kesin olduğunda kesin sayı gösterir; değilse ≥ ya da ≤ ile belirtir.</li>'
      + '<li>Sen ya da bir hedef hastaneden erken çıkınca da bildirim gelir.</li>'
      + '<li>Yeni key kaydetme, "1,500k" gibi fiyatlar, FFScouter kaydı ve poker oranı etiketleri düzeltildi.</li>',
    rel12t: 'Torn kuralları ve gizlilik',
    rel12: '<li>Rehab mesajı düğmesi artık Torn\'da hiçbir şeye tıklamıyor. Açtığın chat kutusuna yazar, Enter\'a sen basarsın.</li>'
      + '<li>Yeni ayar <b>Ayarlar → Uygulama → Premium üyelik bağlantısı</b>. Kapatırsan key\'in üyelik servisine hiç gönderilmez.</li>'
      + '<li>Torn ToS tablosu ve giriş notu artık neyin kiminle paylaşıldığını tek tek gösteriyor.</li>'
      + '<li>Torn oturumu aktarırken tek bir çerez reddedilirse artık oturumun kapanmıyor.</li>'
      + '<li>Oturum koruması açıkken Torn\'un kendi menüleri yine çalışıyor; korumanın artık kendi ayarı var.</li>'
      + '<li>API key değiştirince başka bir oyuncunun verisi artık geçmişine karışamaz.</li>'
      + '<li>Açık temada giriş ekranı artık rahat okunuyor.</li>',
    rel11t: 'Otomatik üyelik',
    rel11: '<li>Uygulamaya giriş yapınca Premium kayıtlı Torn hesabınla bağlanır. Ek düğme ya da onay kutusu yok.</li>'
      + '<li>Üyelik oturumu süresi dolunca ya da uygulama yeniden açılınca kendiliğinden yenilenir. Geçici hatalar ücretsiz araçları hiç etkilemez.</li>'
      + '<li>Xanax gönderince üyelik hemen açılır; gönderen uygulamayı hiç açmamış olsa bile. İki Xanax 30 gün ekler.</li>'
      + '<li>Bir transfer asla iki kez sayılmaz ve üyeliğini başka bir hesap sahiplenemez.</li>',
    rel10t: 'Otomatik Xanax ödemeleri',
    rel10: '<li>Xanax ödemeleri Torn\'un resmî eşya kayıtlarından eşleştiriliyor; yalnızca "some Xanax" yazan bildirimler de dahil.</li>'
      + '<li>Eşleşmemiş eski transferler, gönderildikleri andaki fiyatla otomatik olarak sonuçlandırıldı.</li>'
      + '<li>Üyelik kartları ve üye listesi gerçek Torn isimlerini gösteriyor. İsim ya da ID ile arama yapılabiliyor.</li>'
      + '<li>Premium araçlar üyeler için doğrudan açılıyor. Kayıtlı profiller duraklatma, süre bitimi ve yenilemeden sonra korunuyor.</li>',
    rel9t: 'Premium çalışma alanları',
    rel9: '<li>İsteğe bağlı Premium çalışma alanları: görünüm profilleri, yardımcı filtreleri, oyuncu karşılaştırma, etkinlik hedefleri, seyahat stratejileri ve kayıtlı merit planları.</li>'
      + '<li>Üyelik bağlantısı lrxe8.com üzerinden herkese açık HTTPS ile çalışıyor; VPN ya da ek kurulum gerekmiyor.</li>'
      + '<li>Kayıtlı Premium ayarların üyeliği yenileyince geri geliyor.</li>'
      + '<li>Mevcut tüm araçlar ücretsiz kalıyor.</li>',
    dlEyebrow: 'İndir', dlTitle: 'İndirmeden Torn\'a bir dakikada.',
    s1: 'LRX-Torn-Tracker-Setup.exe kurulumunu çalıştır (yönetici izni istemez).', s2: 'LRX Torn Tracker\'ı başlat.', s3: 'Kendi <b>Limited Access</b> API key\'ini yapıştır.',
    notes: 'Sürüm notları', dlSmall: "Windows 10/11 kurulum dosyası (.exe). Güncellemeler uygulamanın içinden kurulur. macOS sürümü yakında.",
    q1: 'Ücretsiz mi?', a1: 'Evet. Mevcut tüm araçlar ve Torn API verisine erişim ücretsiz. Premium isteğe bağlıdır ve oyun içi Xanax ile ödenir.',
    q2: 'Hangi API key gerekiyor?', a2: 'Torn ayarlarından oluşturduğun bir Limited Access key. Uygulama giriş ekranında seni oraya yönlendirir.',
    q3: 'Torn\'da serbest mi?', a3: 'Kendi key\'inle resmi API\'yi kullanır ve yardımcıları yalnızca bilgi gösterir. Bağımsız bir projedir, resmi bir Torn ürünü değildir.',
    q4: "macOS’ta kullanabilir miyim?", a4: "macOS sürümü yakında. Şu anda Windows 10/11 kurulum dosyasını indirebilirsin.",
    q5: 'Fikir ya da hata nasıl gönderirim?', a5: `Uygulamadaki Geri bildirim butonunu kullan ya da <a href="${GH}/issues" rel="noopener">GitHub</a>'da bir issue aç.`,
    license: 'Lisans', terms: 'Üyelik gizliliği', notices: 'Üçüncü taraf bildirimleri',
    footNote: '<a href="https://www.torn.com/profiles.php?XID=4037017" rel="noopener">Ezlira [4037017]</a> tarafından yapıldı. Bağımsız bir Torn yardımcısıdır, resmi bir Torn ürünü değildir.',
  };
  const ARIA_TR = { Sections: 'Bölümler', Language: 'Dil', 'App screens': 'Uygulama ekranları', 'Credited players': 'Teşekkür edilen oyuncular', Facts: 'Bilgiler', Links: 'Bağlantılar' };

  const SHOTS = {
    overview: {
      en: ["Customize the Overview widget grid with the sidebar collapsed and the searchable widget catalog open. Recovery and full-bar timers are shown alongside your other countdowns.", "Overview with a collapsed sidebar, widget editing and the Add widget catalog"],
      tr: ["Daraltılmış kenar çubuğu ve arama yapılabilen widget kataloğuyla Genel Bakış ızgarasını düzenle. Barların dolum sayaçlarını diğer geri sayımlarla birlikte gör.", "Daraltılmış kenar çubuğu, widget düzenleme ve Widget ekle kataloğuyla Genel Bakış"],
    },
    war: {
      en: ["The Ranked War Payout Planner and FFScouter target estimates help you compare fights and prepare payouts.", "War workspace with the Ranked War Payout Planner and rival faction targets"],
      tr: ["Ranked War Payout Planner ve FFScouter hedef tahminleriyle dövüşleri karşılaştır ve ödül dağılımını hazırla.", "Ranked War Payout Planner ve rakip faction hedefleriyle savaş ekranı"],
    },
    travel: {
      en: ["See proposed departures, arrivals and route stops on the 24-hour TCT dial next to your flight plan.", "Departure Planner with a 24-hour TCT dial and proposed flights"],
      tr: ["Önerilen kalkışları, varışları ve rota duraklarını uçuş planının yanındaki 24 saatlik TCT kadranında gör.", "24 saatlik TCT kadranı ve önerilen uçuşlarla Kalkış Planlayıcı"],
    },
    countries: {
      en: ["Compare destinations with flag-backed country cards showing available stock, profit and restock estimates.", "Travel country cards with national flags and stock and profit indicators"],
      tr: ["Stok, kâr ve stok yenilenme tahminlerini gösteren bayraklı ülke kartlarıyla rotaları karşılaştır.", "Ülke bayrakları, stok ve kâr göstergeleriyle seyahat kartları"],
    },
    settings: {
      en: ["Control which helpers and add-ons appear in Torn, including OC min CPR and Torn Auction Finder.", "Torn helper settings with switches for individual tools and add-ons"],
      tr: ["OC min CPR ve Torn Auction Finder dahil, Torn’da hangi yardımcıların ve eklentilerin görüneceğini seç.", "Torn yardımcıları ve eklentileri için ayrı açma kapama düğmeleri"],
    },
    login: {
      en: ["Sign in with your own Limited Access API key. The Windows app encrypts the saved key locally with Windows DPAPI.", "LRX Torn Tracker sign-in screen with a Limited Access API key field"],
      tr: ["Kendi Limited Access API anahtarınla giriş yap. Windows uygulaması kayıtlı anahtarı yerelde Windows DPAPI ile şifreler.", "Limited Access API anahtarı alanıyla LRX Torn Tracker giriş ekranı"],
    },
  };

  /* ---------- Language ---------- */
  const EN = {};
  $$('[data-i18n]').forEach((el) => { EN[el.dataset.i18n] = el.textContent; });
  $$('[data-i18n-html]').forEach((el) => { EN[el.dataset.i18nHtml] = el.innerHTML; });
  const descriptions = { en: "A Windows companion for Torn City with customizable widgets, war and faction intel, a 24-hour departure planner and Torn helpers. Saves your Limited Access API key with Windows DPAPI encryption.", tr: "Özelleştirilebilir widget’lar, savaş ve faction istihbaratı, 24 saatlik kalkış planlayıcı ve Torn yardımcıları içeren Windows uygulaması. Limited Access API anahtarını Windows DPAPI ile şifreler." };
  const ARIA_EN = new Map($$('[aria-label]').map((el) => [el, el.getAttribute('aria-label')]));
  let lang = 'en';
  try { lang = localStorage.getItem(LANG_KEY) === 'tr' ? 'tr' : 'en'; } catch {}
  let shot = 'overview';

  function applyLang(next, save) {
    lang = next === 'tr' ? 'tr' : 'en';
    document.documentElement.lang = lang;
    $$('meta[name="description"], meta[property="og:description"]').forEach((meta) => {
      meta.content = descriptions[lang];
    });
    const dict = lang === 'tr' ? TR : EN;
    $$('[data-i18n]').forEach((el) => { const v = dict[el.dataset.i18n] ?? EN[el.dataset.i18n]; if (v != null) el.textContent = v; });
    $$('[data-i18n-html]').forEach((el) => { const v = dict[el.dataset.i18nHtml] ?? EN[el.dataset.i18nHtml]; if (v != null) el.innerHTML = v; });
    ARIA_EN.forEach((en, el) => { if (!el.classList.contains('brand')) el.setAttribute('aria-label', lang === 'tr' ? (ARIA_TR[en] || en) : en); });
    $$('.lang button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
    $$('.people li').forEach((li) => { li.querySelector('small').textContent = li.dataset['role' + (lang === 'tr' ? 'Tr' : 'En')]; });
    showShot(shot, false);
    flex?.setRoles(people.map((p) => p.li.dataset['role' + (lang === 'tr' ? 'Tr' : 'En')]));
    updateFlexCaption();
    if (save) { try { localStorage.setItem(LANG_KEY, lang); } catch {} }
    document.documentElement.classList.remove('lang-wait');
  }
  $$('.lang button').forEach((b) => b.addEventListener('click', () => applyLang(b.dataset.lang, true)));

  /* ---------- Screens ---------- */
  const shotImg = $('#shot-img'), shotCap = $('#shot-cap'), panel = $('#shot-panel');
  const tabs = $$('.shot-tabs [role="tab"]');
  const shotUrl = (name, width) => `/assets/LRXe8-tt-${name}-${width}${lang === 'tr' ? '-tr' : ''}.webp?v=${SHOT_VERSION}`;
  function showShot(name, animate = true) {
    shot = name;
    const src = shotUrl(name, 1600);
    const set = `${shotUrl(name, 960)} 960w, ${src} 1600w`;
    const [cap, alt] = SHOTS[name][lang];
    tabs.forEach((t) => { const on = t.dataset.shot === name; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; if (on) panel.setAttribute('aria-labelledby', t.id); });
    shotCap.textContent = cap;
    if (shotImg.getAttribute('src') === src) { shotImg.alt = alt; return; }
    const swap = () => { shotImg.srcset = set; shotImg.src = src; shotImg.alt = alt; };
    if (!animate || reduced) { swap(); return; }
    shotImg.classList.add('swap');
    const pre = new Image(); pre.srcset = set; pre.sizes = shotImg.sizes; pre.src = src;
    const done = () => { swap(); requestAnimationFrame(() => shotImg.classList.remove('swap')); };
    (pre.decode ? pre.decode() : Promise.resolve()).then(done, done);
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => showShot(t.dataset.shot));
    t.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : e.key === 'Home' ? -i : e.key === 'End' ? tabs.length - 1 - i : 0;
      if (!d) return; e.preventDefault();
      const n = tabs[(i + d + tabs.length) % tabs.length]; n.focus(); showShot(n.dataset.shot);
    });
  });
  // warm the cache for the other screens once the page is idle
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1500));
  idle(() => Object.keys(SHOTS).forEach((name) => { const i = new Image(); i.src = shotUrl(name, window.innerWidth > 980 ? 1600 : 960); }));

  /* ---------- Header, menu, reveal ---------- */
  const top = $('#top');
  const onScroll = () => top.classList.toggle('scrolled', window.scrollY > 24);
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  const menu = $('#menu'), nav = $('#nav');
  menu.addEventListener('click', () => { const open = menu.getAttribute('aria-expanded') !== 'true'; menu.setAttribute('aria-expanded', String(open)); nav.classList.toggle('open', open); });
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) { menu.setAttribute('aria-expanded', 'false'); nav.classList.remove('open'); } });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('open')) { menu.setAttribute('aria-expanded', 'false'); nav.classList.remove('open'); menu.focus(); } });

  if ('IntersectionObserver' in window) {
    $$('.screens .head, .shot, .features .head, .card, .premium-note, .rules-card, .credits .head, .releases .head, .rel, .dl-card').forEach((el) => el.classList.add('reveal'));
    const io = new IntersectionObserver((list) => list.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { rootMargin: '0px 0px -8% 0px' });
    $$('.reveal').forEach((el) => io.observe(el));
    const links = new Map($$('.nav a').map((a) => [a.getAttribute('href').slice(1), a]));
    const spy = new IntersectionObserver((list) => list.forEach((en) => {
      if (!en.isIntersecting) return;
      links.forEach((a, id) => a.setAttribute('aria-current', String(id === en.target.id)));
    }), { rootMargin: '-45% 0px -50% 0px' });
    links.forEach((a, id) => { const s = document.getElementById(id); if (s) spy.observe(s); });
  }

  /* ---------- Hero: the app's pixel city ---------- */
  const heroCanvas = $('#hero-waves');
  if (window.LRXShapeWaves && heroCanvas) {
    try {
      const waves = window.LRXShapeWaves.create(heroCanvas, reduced ? { intro: false, speed: 0.25 } : {});
      waves.start();
      if ('IntersectionObserver' in window) new IntersectionObserver((en) => (en[0].isIntersecting ? waves.start() : waves.stop())).observe($('#hero'));
      document.addEventListener('visibilitychange', () => (document.hidden ? waves.stop() : waves.start()));
    } catch (e) { console.warn('waves', e); }
  }

  /* ---------- Hero: New Year scene (Christmas Town, 19 Dec 16:00 - 31 Dec 16:00 TCT, or ?newyear=1 for a preview) ---------- */
  const newYearCanvas = $('#hero-newyear');
  if (window.LRXNewYear && newYearCanvas) {
    try {
      const scene = window.LRXNewYear.create(newYearCanvas, {
        lang: () => (document.documentElement.lang === 'tr' ? 'tr' : 'en'),
        card: () => $('.hero-card'),
        reduced: () => Boolean(reduced),
        force: window.LRXNewYear.forced(location.search),
      });
      // Runs only while the tab is visible and the hero is in view; coming back to the tab must not restart it off-screen.
      let heroInView = true;
      scene.start('build');
      if ('IntersectionObserver' in window) {
        new IntersectionObserver((en) => {
          heroInView = en[0].isIntersecting;
          if (heroInView && !document.hidden) scene.start(); else scene.stop();
        }).observe($('#hero'));
      }
      document.addEventListener('visibilitychange', () => (document.hidden || !heroInView ? scene.stop() : scene.start()));
    } catch (e) { console.warn('newyear', e); }
  }

  /* ---------- Credits ---------- */
  const people = $$('.people li').map((li) => ({
    li, id: li.dataset.id, name: li.querySelector('b').textContent.trim(),
    role: li.dataset.roleEn, initials: li.querySelector('.pic').dataset.initials,
    src: li.querySelector('.pic img')?.getAttribute('src') || null,
  }));
  const flexBox = $('#flex');
  let flex = null, flexIndex = 0;
  function updateFlexCaption() {
    const p = people[flexIndex]; if (!p || !flex) return;
    const title = $('#flex-title');
    title.textContent = '';
    const small = document.createElement('small'); small.textContent = p.li.dataset['role' + (lang === 'tr' ? 'Tr' : 'En')];
    const id = document.createElement('span'); id.className = 'mono'; id.textContent = `[${p.id}]`;
    title.append(small, document.createTextNode(p.name), id);
    $('#flex-count').textContent = `${flexIndex + 1} / ${people.length}`;
    $('#flex-link').href = `https://www.torn.com/profiles.php?XID=${p.id}`;
  }
  async function startFlex() {
    if (reduced || !window.LRXFlex) return;
    try { await Promise.race([document.fonts?.ready, new Promise((r) => setTimeout(r, 1200))]); } catch {}
    try {
      flex = window.LRXFlex.create({
        stage: $('.flex-stage'), canvas: $('#flex-gl'), people,
        fonts: { sans: '"Inter", "Segoe UI", system-ui, sans-serif', mono: '"LRX TT Mono", ui-monospace, monospace' },
        onChange: (i) => { flexIndex = i; updateFlexCaption(); },
      });
    } catch (e) { console.warn('flex', e); flex = null; }
    if (!flex) return;
    flex.onLost = () => { flexBox.dataset.ready = 'false'; };
    flexBox.dataset.ready = 'true';
    flex.setRoles(people.map((p) => p.li.dataset['role' + (lang === 'tr' ? 'Tr' : 'En')]));
    $('#flex-prev').addEventListener('click', () => flex.prev());
    $('#flex-next').addEventListener('click', () => flex.next());
    flexBox.addEventListener('keydown', (e) => {
      if (e.target.closest('a')) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); flex.next(); } else if (e.key === 'ArrowLeft') { e.preventDefault(); flex.prev(); }
    });
    updateFlexCaption();
    document.fonts?.ready.then(() => flex?.redraw());
  }

  applyLang(lang, false);
  startFlex();
})();
