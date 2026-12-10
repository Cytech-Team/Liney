/* Liney public site: runtime translation. Thai is the source language in the HTML; English and Traditional Chinese are applied here. */
(function () {
  "use strict";

  var DATA = {
 "en": {
  "ข้ามไปยังเนื้อหา": "Skip to content",
  "หน้าแรก": "Home",
  "ฟีเจอร์": "Features",
  "เบื้องหลัง": "Under the hood",
  "ดาวน์โหลด": "Download",
  "อ้าว ไปไหนแล้วเนี่ย": "Oops, where did it go?",
  "หน้านี้อาจถูกย้ายหรือลบไปแล้ว ลองกลับไปหน้าแรก หรือเปิดหน้าดาวน์โหลด Liney ได้เลย": "This page may have been moved or removed. Try going back to the home page or open the Liney download page.",
  "กลับหน้าแรก ↗": "Back to home ↗",
  "ดาวน์โหลด Liney ↓": "Download Liney ↓",
  "สำรวจ": "Explore",
  "เบื้องหลังระบบ": "How it works",
  "ข้อควรรู้": "Good to know",
  "ติดต่อ": "Contact",
  "Cytech Team Development · ไม่ใช่ผลิตภัณฑ์จาก LINE / LY Corporation": "Cytech Team Development · Not a product of LINE / LY Corporation",
  "ไม่พบหน้านี้ — Liney": "Page not found — Liney",
  "Liney หน้าแรก": "Liney home",
  "เมนูหลัก": "Main menu",
  "ดาวน์โหลดและ FAQ — Liney": "Download and FAQ — Liney",
  "เอา Liney": "Put Liney",
  "ไปไว้บน": "on your",
  "เลือกแพ็กเกจที่ตรงกับ Linux ของคุณ หน้าเว็บจะดึงเวอร์ชัน ชื่อไฟล์ ขนาด และลิงก์จาก GitHub Release ล่าสุดโดยตรง ปุ่มดาวน์โหลดจะแสดงเฉพาะไฟล์ที่มีอยู่จริงใน Release นั้น": "Pick the package that matches your Linux. This page reads the version, file names, sizes and links straight from the latest GitHub Release, and only shows download buttons for files that really exist in that release.",
  "เลือกแพ็กเกจ ↓": "Choose a package ↓",
  "ดู GitHub Release ↗": "View GitHub Release ↗",
  "กำลังตรวจสอบ...": "Checking...",
  "กำลังตรวจ GitHub Releases": "Checking GitHub Releases",
  "ดาวน์โหลดจากไฟล์ที่เผยแพร่จริงเท่านั้น": "Downloads come only from files that are actually published",
  "เลือกไฟล์ให้ตรง": "Pick the right file",
  "กับเครื่องของคุณ": "for your machine",
  "สถาปัตยกรรม CPU": "CPU architecture",
  "เปิด Terminal แล้วพิมพ์": "Open a terminal and type",
  "เพื่อดู CPU architecture": "to see your CPU architecture",
  "กำลังตรวจสอบไฟล์ที่รองรับ…": "Checking supported files…",
  "โหลดมาแล้วเปิดใช้ได้เลย เหมาะกับการทดลอง Liney โดยไม่ต้องเพิ่มแพ็กเกจลงระบบ": "Download and run it right away. Good for trying Liney without adding a package to your system.",
  "กำลังตรวจสอบ…": "Checking…",
  "ดู Release ↗": "View release ↗",
  "แพ็กเกจสำหรับตระกูล Debian ติดตั้งด้วย apt หรือตัวจัดการแพ็กเกจของดิสโทร": "Package for the Debian family. Install it with apt or your distribution's package manager.",
  "สำหรับ Fedora และระบบที่รองรับแพ็กเกจ RPM ดาวน์โหลดแล้วติดตั้งด้วย dnf": "For Fedora and other systems that support RPM packages. Download it and install with dnf.",
  "ไฟล์ .flatpak แบบ bundle จาก GitHub Release ไม่ใช่แอปที่เผยแพร่บน Flathub": "A .flatpak bundle from the GitHub Release. It is not an app published on Flathub.",
  "Archive แบบพกพา สำหรับผู้ใช้ที่ต้องการจัดการไฟล์และ dependencies ด้วยตัวเอง": "A portable archive for users who want to manage files and dependencies themselves.",
  "ยังไม่มีบน AUR": "Not on the AUR yet",
  "ขณะนี้ยังไม่มีแพ็กเกจ Arch Linux ที่เผยแพร่บน AUR หรือไฟล์ติดตั้ง Arch ใน GitHub Release จึงยังไม่มีคำสั่ง yay -S liney ที่ใช้งานได้": "There is currently no Arch Linux package published on the AUR, nor an Arch installer in the GitHub Release, so there is no working yay -S liney command yet.",
  "ยังไม่มีไฟล์ติดตั้ง": "No installer yet",
  "ตรวจสอบ Release ↗": "Check the release ↗",
  "ดาวน์โหลดจากแหล่งทางการของโปรเจกต์": "Download from the project's official source",
  "ปุ่มดาวน์โหลดจะพาไปยังไฟล์ที่แนบอยู่กับ GitHub Release ของ Cytech-Team/Liney โดยตรง หาก Release ใดไม่มีไฟล์ checksum แยก อย่าเข้าใจว่ามี SHA-256 ให้ตรวจสอบแล้ว": "Download buttons link directly to files attached to the Cytech-Team/Liney GitHub Release. If a release has no separate checksum file, do not assume a SHA-256 is available to verify.",
  "ไม่รู้จะติดตั้งยังไง?": "Not sure how to install?",
  "เอาคำสั่งไปเลย": "Here are the commands",
  "กดปุ่มดาวน์โหลดของแพ็กเกจที่ต้องการ แล้วคัดลอกคำสั่งที่ระบบเติมชื่อไฟล์จาก Release จริงให้โดยอัตโนมัติ คำสั่งตัวอย่างทำงานจากโฟลเดอร์": "Press the download button of the package you want, then copy the command, which is filled in automatically with the real file name from the release. The sample commands run from the folder",
  "คัดลอก": "Copy",
  "ดาวน์โหลดไฟล์จากด้านบน แล้วเปิด Terminal ในโฟลเดอร์ที่เก็บไฟล์": "Download the file above, then open a terminal in the folder where you saved it.",
  "ติดตั้งเสร็จแล้วทำอะไรต่อ?": "What next after installing?",
  "เปิด Liney → อ่านคำเตือน → เข้าสู่ระบบผ่าน QR หรือ Email ตามโหมดที่รองรับ ก่อนรายงานปัญหาโปรดลบข้อมูลบัญชีและ token ออกจาก log": "Open Liney → read the warning → sign in with QR or email, depending on the supported mode. Before reporting a problem, remove account data and tokens from your logs.",
  "ตรวจสอบก่อน": "Check first",
  "ติดตั้งใช้งาน": "Installation",
  "ไม่ใช่ทุก Release ที่มีไฟล์ครบทุกสถาปัตยกรรม ให้ดูเฉพาะตัวเลือกที่หน้าเว็บระบุว่ามีไฟล์พร้อมดาวน์โหลด": "Not every release has files for every architecture. Use only the options this page marks as available to download.",
  "ปัจจุบันยังไม่มีเวอร์ชัน Windows หรือ macOS ที่รองรับ เน้น Linux x86_64 / aarch64 ตามไฟล์ที่เผยแพร่จริง": "There is currently no supported Windows or macOS version. The focus is Linux x86_64 / aarch64, matching the files actually published.",
  "ส่วน UI ใช้ Electron และ Chromium ที่รวมมากับตัวแอป": "The UI uses Electron and the Chromium bundled with the app.",
  "การโทรและแชร์หน้าจอใช้ Native helper แยกความสามารถของไมค์ กล้อง และ Wayland/X11 การรองรับขึ้นกับอุปกรณ์": "Calls and screen sharing use native helpers that keep microphone, camera and Wayland/X11 capabilities separate. Support depends on your hardware.",
  "ใช้ Secret Service หรือ KWallet สำหรับ credential หากใช้ไม่ได้จะเป็น session-only เพื่อเลี่ยง plaintext token": "Credentials are stored with Secret Service or KWallet. If neither is available, they are kept for the session only to avoid plaintext tokens.",
  "คำถามที่": "Questions",
  "คนมักสงสัย": "people often ask",
  "ดูรายละเอียดเพิ่มเติมในเอกสารและส่งปัญหาที่ทำซ้ำได้ผ่าน GitHub Issues": "See the docs for more details and report reproducible problems through GitHub Issues.",
  "แจ้งปัญหา ↗": "Report a problem ↗",
  "Liney เป็นแอป LINE ทางการไหม?": "Is Liney an official LINE app?",
  "ไม่ใช่ Liney เป็นไคลเอนต์อิสระ ใช้การเชื่อมต่อที่ไม่เป็นทางการและไม่ได้รับรองโดย LY Corporation การใช้งานอาจมีความเสี่ยงต่อบัญชี": "No. Liney is an independent client. It uses an unofficial connection that is not endorsed by LY Corporation, and using it may put your account at risk.",
  "อ่าน Safety Notice": "Read the Safety Notice",
  "ทำไมยังใช้ yay -S liney ไม่ได้?": "Why doesn't yay -S liney work yet?",
  "ในโปรเจกต์มีไฟล์ PKGBUILD แต่ยังไม่ปรากฏว่าเผยแพร่แพ็กเกจบน AUR จริง ใช้ AppImage หรือไฟล์จาก GitHub Releases ก่อน": "The project contains a PKGBUILD, but no package has been published on the AUR yet. Use the AppImage or files from GitHub Releases for now.",
  "โทรเสียงและวิดีโอคอลเสถียรหรือยัง?": "Are voice and video calls stable yet?",
  "มีโครงสร้างการโทรเสียง 1:1 แล้ว แต่การรับสายและวิดีโอคอลยังอยู่ในระดับทดลอง ต้องทดสอบด้วยบัญชีจริงเพิ่มเติม": "1:1 voice calling is in place, but answering calls and video calls are still experimental and need more testing with real accounts.",
  "Liney Lite หรือ Windows/macOS จะมาเมื่อไร?": "When will Liney Lite or Windows/macOS arrive?",
  "ยังไม่มีกำหนด Liney Lite เป็นเพียงแนวคิดที่พิจารณาอยู่ ส่วนแพลตฟอร์มอื่นยังไม่ใช่เป้าหมายปัจจุบัน": "There is no schedule. Liney Lite is only an idea under consideration, and other platforms are not a current goal.",
  "ข้อมูล Liney อยู่ที่ไหน?": "Where is Liney's data stored?",
  "Liney Desktop เก็บข้อมูลใน": "Liney Desktop stores its data in",
  "โดยใช้ SQLite ภายในเครื่อง สำหรับรายละเอียดการจัดการข้อมูลดู": "using a local SQLite database. For details on how data is handled, see",
  "Liney ไม่ได้สังกัดหรือได้รับการรับรองจาก LY Corporation การใช้โปรโตคอลไม่เป็นทางการอาจขัดกับข้อกำหนดของ LINE และอาจกระทบต่อบัญชีผู้ใช้": "Liney is not affiliated with or endorsed by LY Corporation. Using an unofficial protocol may violate LINE's terms and may affect your account.",
  "ดาวน์โหลด Liney สำหรับ Linux: AppImage, DEB, RPM, Flatpak พร้อมลิงก์ตรงจาก GitHub Releases และคู่มือติดตั้ง": "Download Liney for Linux: AppImage, DEB, RPM and Flatpak, with direct links from GitHub Releases and an install guide.",
  "ฟีเจอร์ — Liney บน Linux": "Features — Liney on Linux",
  "หนึ่งแอป": "One app",
  "คุยครบเรื่องสำคัญ": "for the chats that matter",
  "สำรวจระบบที่ Liney พัฒนาไปแล้ว พร้อมสถานะความพร้อมตรงไปตรงมา ทั้งฟีเจอร์หลักและส่วนที่ยังอยู่ระหว่างทดลอง": "Explore what Liney has built so far, with a straightforward readiness status for both the core features and the parts still being tested.",
  "ทดลองใช้บน Linux ↗": "Try it on Linux ↗",
  "ดูรายการฟีเจอร์ ↓": "See the feature list ↓",
  "ฟีเจอร์เยอะได้": "Plenty of features,",
  "ไม่ต้องทำให้ชีวิตยาก": "without making life hard",
  "ความสามารถที่มาจากโปรเจกต์จริง ทั้งระบบแชต การจัดเก็บในเครื่อง และส่วนที่กำลังทดลอง แต่ละฟีเจอร์มีสถานะชัดเจน": "Capabilities that come from the real project: the chat system, local storage and the parts still being tested. Each feature has a clear status.",
  "มีระบบแล้ว": "Available",
  "แชตต่อได้เลย": "Keep chatting",
  "แชตเดี่ยว กลุ่ม ส่งข้อความ รูปภาพ ไฟล์ สติกเกอร์ และระบบติดตามสถานะส่งข้อความ": "One-to-one and group chats, text, images, files, stickers and message delivery tracking.",
  "จาก Linux ถึงเพื่อนทุกคน": "From Linux to all your friends",
  "คุยต่อได้แล้ว!": "Ready to keep talking!",
  "คุยกับ Official Account": "Talk to Official Accounts",
  "แสดง Flex และ Rich Message จากบัญชี LINE OA รวมถึง action ที่ไคลเอนต์รองรับ": "Shows Flex and Rich Messages from LINE OA accounts, including the actions the client supports.",
  "ข้อความแบบ Flex": "Flex messages",
  "การ์ดและข้อความจากบัญชีทางการ": "Cards and messages from official accounts",
  "กำลังทดลอง": "Experimental",
  "คุยกันด้วยเสียง": "Talk by voice",
  "มีระบบโทรเสียง 1:1 และ Native audio helper ส่วนรับสายและวิดีโอคอลยังต้องทดสอบกับบัญชีจริง": "1:1 voice calling and a native audio helper are in place. Answering calls and video calls still need testing with real accounts.",
  "ต้องตรวจสอบจริง": "Needs real-world checking",
  "Album และ Note": "Albums and Notes",
  "มีหน้าดูอัลบั้ม รูปภาพ และจัดการ Note ความพร้อมขึ้นอยู่กับ LINEJS และบริการ LINE": "There are screens for albums, photos and managing Notes. Readiness depends on LINEJS and LINE's services.",
  "เกิดมาเพื่อ Desktop": "Born for the desktop",
  "System Tray, แจ้งเตือน และระบบจับภาพหน้าจอที่เลือก backend ตาม Wayland/X11": "System tray, notifications and screen capture that picks its backend for Wayland or X11.",
  "เก็บประวัติในเครื่อง": "History kept on your machine",
  "SQLite, sync state, outbox และ credential wallet เมื่อตัวระบบรองรับ ไม่ต้องพึ่งเซิร์ฟเวอร์ข้อความกลางของ Liney Desktop": "SQLite, sync state, an outbox and a credential wallet when the system supports it. No central Liney Desktop message server is needed.",
  "* สถานะอ้างอิงจากซอร์สของ Liney ไม่ใช่การรับประกันว่าใช้งานได้ครบทุกบัญชีหรือทุกสภาพแวดล้อม Linux": "* Status is based on Liney's source code and is not a guarantee that everything works on every account or Linux environment.",
  "อ่านข้อจำกัดก่อนใช้ ↗": "Read the limitations before use ↗",
  "รู้ก่อนใช้": "Know before you use",
  "ว่าอะไรพร้อมแค่ไหน": "what is ready, and how ready",
  "คำว่า “มีระบบแล้ว” หมายถึงมีการพัฒนาในซอร์ส ไม่ได้เท่ากับผ่านการทดสอบทุกบัญชีหรือทุกดิสโทร": "“Available” means it exists in the source code. It does not mean it has been tested on every account or distribution.",
  "แชตและระบบพื้นฐาน": "Chat and core systems",
  "แชตเดี่ยว/กลุ่ม, การส่งสื่อ, ข้อความ OA, การแจ้งเตือน, SQLite และระบบ sync/outbox": "One-to-one and group chat, sending media, OA messages, notifications, SQLite and the sync/outbox system.",
  "โทรเสียงและอุปกรณ์": "Voice calls and devices",
  "โครงสร้างโทร 1:1 และ Native audio มีแล้ว แต่รับสาย/วิดีโอคอลและความเข้ากันได้กับอุปกรณ์ยังต้องทดสอบจริง": "1:1 calling and native audio are in place, but answering calls, video calls and device compatibility still need real testing.",
  "ต้องตรวจสอบเพิ่มเติม": "Needs further checking",
  "อัลบั้มและ Note": "Albums and Notes",
  "มีหน้าจอและระบบเรียกข้อมูล แต่การทำงานจริงยังขึ้นกับ LINEJS และบริการ LINE ที่อาจเปลี่ยนแปลงได้": "The screens and data loading exist, but how well they work still depends on LINEJS and LINE's services, which may change.",
  "อยากรู้ว่า Liney": "Curious how Liney",
  "ทำงานยังไง?": "works?",
  "อ่านเบื้องหลังระบบ ↗": "Read how it works ↗",
  "ฟีเจอร์แชต LINE บน Linux ของ Liney พร้อมสถานะการพัฒนาที่ตรวจสอบได้ และรายละเอียด Calls, Album, Official Account, Native Desktop": "Liney's LINE chat features on Linux with verifiable development status, plus details on calls, albums, Official Accounts and the native desktop.",
  "Liney — LINE บน Linux ที่ไม่ต้องอ้อม": "Liney — LINE on Linux, no detours",
  "LINE บน Linux": "LINE on Linux",
  "ที่ไม่ต้อง": "with no",
  "อ้อม": "detours",
  "เดสก์ท็อป LINE client ที่เก็บแชตไว้ในเครื่อง เปิดแล้วเห็นทันที รับข้อความผ่าน push เป็นหลัก และติดตั้งได้จริงบน Linux ที่คุณใช้อยู่": "A desktop LINE client that keeps your chats on your machine. Open it and see them instantly. It receives messages mainly over push and installs on the Linux you actually use.",
  "ดาวน์โหลดสำหรับ Linux": "Download for Linux",
  "ดูฟีเจอร์": "See features",
  "รุ่นล่าสุด": "Latest version",
  "แชต": "Chats",
  "ค้นหาแชตหรือเพื่อน": "Search chats or friends",
  "ทั้งหมด": "All",
  "ยังไม่อ่าน": "Unread",
  "กลุ่ม 5/10 ปี 2569": "Class group 5/10, 2026",
  "@คุณ": "@you",
  "ฝากดูไฟล์ด้วยนะ": "Please take a look at the file",
  "นัท": "Nat",
  "เดี๋ยวส่งรูปให้": "I'll send the photo soon",
  "ครู": "Teacher",
  "ครูอร": "Teacher Orn",
  "ขอบคุณค่ะ": "Thank you",
  "สรุปบทที่ 4 แล้ว": "Chapter 4 summary done",
  "เมื่อวาน": "Yesterday",
  "5 คน · กำลังใช้งาน": "5 people · active",
  "วันนี้": "Today",
  "น": "N",
  "สรุปงานไว้ใน": "I put the summary in",
  "แล้วนะ": "already",
  "เห็นแล้ว ขอบคุณ!": "Got it, thanks!",
  "12:39 · อ่านแล้ว": "12:39 · Read",
  "ป": "P",
  "ปอ": "Por",
  "ส่งรูปให้แล้ว": "Sent you the photos",
  "2 รูป": "2 photos",
  "ส่งข้อความ…": "Send a message…",
  "ข้อมูลอยู่ในเครื่อง": "Your data stays on your machine",
  "01 / ทำไม Liney": "01 / Why Liney",
  "แชตที่อยู่กับคุณ": "Chats that stay with you",
  "ไม่ใช่แค่แท็บในเบราว์เซอร์": "not just a browser tab",
  "Liney เป็นเดสก์ท็อปแอปจริง ไม่ใช่เว็บห่อหน้าต่าง — และเลือกเส้นทางข้อมูลที่ทำให้แชตเปิดได้เร็วทุกครั้ง": "Liney is a real desktop app, not a website in a window, and it chooses a data path that makes chats open fast every time.",
  "ข้อมูลอยู่กับเครื่องคุณ": "Your data stays with you",
  "แชต ประวัติ และมีเดียถูกแคชใน SQLite เปิดแอปแล้วเห็นทันที ไม่ต้องรอโหลดใหม่จากศูนย์ทุกครั้ง": "Chats, history and media are cached in SQLite. Open the app and see them right away, with no reload from scratch every time.",
  "หน้าตาแบบเดสก์ท็อปจริง": "A genuinely desktop feel",
  "คีย์บอร์ด เมนูคลิกขวา ลากไฟล์ และหน้าต่างดูภาพแยก — ใช้เมาส์และคีย์บอร์ดได้เต็มที่เหมือนแอปอื่นบนเดสก์ท็อป": "Keyboard shortcuts, right-click menus, drag-and-drop files and a separate image viewer window. Use your mouse and keyboard fully, like any other desktop app.",
  "Push ก่อน polling สำรอง": "Push first, polling as backup",
  "รับข้อความผ่าน LINE push เป็นหลัก ถ้า transport สะดุดจะสลับไป polling ให้เอง โดยไม่ปล่อยให้แชตหยุดนิ่ง": "Messages arrive mainly over LINE push. If the transport stumbles, it switches to polling on its own so chats never stall.",
  "02 / เบื้องหลัง": "02 / Under the hood",
  "แยกชั้นให้ชัด": "Clearly separated layers",
  "เพื่อให้ซ่อมได้จริง": "so things can really be fixed",
  "UI, engine และข้อมูลในเครื่องแยกจากกันชัดเจน ทำให้เปลี่ยนหรือซ่อมส่วนใดส่วนหนึ่งได้โดยไม่ลากทั้งแอปไปด้วย": "The UI, engine and local data are cleanly separated, so you can change or repair one part without dragging the whole app along.",
  "หน้าต่างเดสก์ท็อปและ UI ที่ใช้ร่วมกับเว็บ build เดิม": "The desktop window and a UI shared with the existing web build.",
  "engine ทำงานในโปรเซสแยก พร้อม adapter กัน LINEJS หลุดออกมาที่ UI": "The engine runs in a separate process, with an adapter that keeps LINEJS from leaking into the UI.",
  "SQLite ในเครื่อง": "Local SQLite",
  "แหล่งข้อมูลหลักของแชตที่แคชไว้ เปิดแล้วอ่านได้แม้เน็ตไม่พร้อม": "The main source of truth for cached chats. You can read them even when the network isn't ready.",
  "อ่านสถาปัตยกรรมทั้งหมด": "Read the full architecture",
  "03 / ติดตั้ง": "03 / Install",
  "ติดตั้งในไม่กี่นาที": "Install in minutes",
  "บน Linux ที่คุณใช้": "on the Linux you use",
  "เลือกแพ็กเกจที่ตรงกับระบบของคุณ ไฟล์ทุกตัวมาจาก GitHub Releases ที่ลงนามและตรวจสอบแล้ว ไม่ต้องติดตั้ง Node.js หรือ LINEJS เอง": "Choose the package that matches your system. Every file comes from GitHub Releases. You do not need to install Node.js or LINEJS yourself.",
  "ดู Releases ทั้งหมด": "See all releases",
  "ดาวน์โหลด Liney": "Download Liney",
  "ดูก่อนว่ามีอะไรบ้าง": "See what's included first",
  "04 / เริ่มใช้งาน": "04 / Get started",
  "มี Linux ก็มี Liney": "Got Linux? Get Liney",
  "ลองใช้ แชร์ความคิดเห็น และช่วยกันทำให้การแชตบน Linux ดีขึ้น": "Try it, share your thoughts and help make chatting on Linux better.",
  "โปรเจกต์อิสระ เปิดซอร์สให้ตรวจสอบได้": "An independent project with source code open for inspection.",
  "ดาวน์โหลดเลย": "Download now",
  "แจ้งปัญหา / เสนอไอเดีย": "Report a problem / suggest an idea",
  "ควรรู้ก่อนใช้งาน": "Before you use it",
  "Liney เป็นไคลเอนต์อิสระ ไม่เกี่ยวข้องกับหรือได้รับการรับรองจาก LY Corporation การใช้โปรโตคอลที่ไม่เป็นทางการอาจขัดกับข้อกำหนดของ LINE และมีความเสี่ยงต่อบัญชี": "Liney is an independent client, not related to or endorsed by LY Corporation. Using an unofficial protocol may violate LINE's terms and puts your account at risk.",
  "อ่าน Safety Notice ↗": "Read the Safety Notice ↗",
  "Liney — LINE client สำหรับ Linux ที่เก็บข้อมูลในเครื่อง เปิดแล้วเห็นแชตทันที พร้อม PUSH เป็นหลักและ polling สำรอง ดาวน์โหลด AppImage, DEB, RPM หรือ Flatpak จาก GitHub Releases จริง": "Liney — a LINE client for Linux that keeps data on your machine and shows chats the moment you open it, with push first and polling as backup. Download the AppImage, DEB, RPM or Flatpak from the real GitHub Releases.",
  "เดสก์ท็อป LINE client สำหรับ Linux ที่ออกแบบจากคนใช้ Linux จริง — local-first, push-first และติดตั้งได้จริง": "A desktop LINE client for Linux designed by people who actually use Linux: local-first, push-first and genuinely installable.",
  "เพื่อน": "Friends",
  "โทร": "Calls",
  "ตั้งค่า": "Settings",
  "แพ็กเกจ Liney พร้อมตัวเลือก AppImage, DEB, RPM และ Flatpak": "Liney packages with AppImage, DEB, RPM and Flatpak options",
  "TLL-1.0 คือใบอนุญาตเฉพาะของ Liney สำหรับการใช้และแจกจ่ายซอร์สโค้ด โดยมีเงื่อนไขเรื่องการเปิดเผยซอร์สส่วนที่ดัดแปลงและการใช้แบรนด์": "TLL-1.0 is Liney's own license for using and distributing the source code, with conditions on disclosing modified source and on using the brand.",
  "ในหน้านี้": "On this page",
  "การแจกจ่าย": "Distribution",
  "ทำทีละอย่าง": "One thing at a time,",
  "ให้มันดีจริง": "done properly",
  "พื้นที่รวบรวมทิศทางการพัฒนาของ Liney อย่างชัดเจน ระหว่างสิ่งที่กำลังโฟกัสกับไอเดียที่ยังไม่ได้ตกลงหรือประกาศเปิดตัว": "A clear place to collect Liney's direction, separating what we are focused on from ideas that are not yet agreed or announced.",
  "ดูแผนพัฒนา ↓": "See the plan ↓",
  "เสนอความคิดเห็น ↗": "Share your feedback ↗",
  "ของดีต้องค่อย ๆ": "Good things take",
  "ทำให้มันดีจริง": "time to get right",
  "Liney ยังอยู่ระหว่างพัฒนา เราแยกระหว่างสิ่งที่ทำอยู่ กับสิ่งที่เป็นเพียงไอเดียจากชุมชนให้ชัดเจน": "Liney is still under development. We keep what we are working on clearly apart from ideas that only come from the community.",
  "การซิงก์ที่เชื่อถือได้ ประสิทธิภาพ การโทร และรายละเอียด UX": "Reliable sync, performance, calls and UX details",
  "โฟกัสตอนนี้": "Focus now",
  "แนวคิดเวอร์ชันเน้น Chat, Calls และ Albums ยังไม่มีรุ่นที่เปิดให้ใช้งาน": "A version centered on chat, calls and albums is only a concept. There is no release available yet.",
  "กำลังพิจารณา": "Under consideration",
  "ยังไม่มีแผนพอร์ตตอนนี้ อาจทบทวนหากมีความต้องการจากชุมชนเพียงพอ": "There is no porting plan right now. It may be reconsidered if there is enough demand from the community.",
  "ยังไม่กำหนด": "Not scheduled",
  "รับฟังชุมชน": "We listen to the community",
  "แต่ไม่ใช่คำสัญญา": "but this is not a promise",
  "ทิศทางอาจเปลี่ยนได้ตามปัญหาที่พบจริง ความพร้อมของเทคโนโลยี และความต้องการจากผู้ใช้งาน": "Direction may change based on real problems found, the readiness of the technology and what users need.",
  "เป้าหมายหลัก": "Main goal",
  "เพิ่มเสถียรภาพและแก้จุดติดขัดก่อนเพิ่มภาระดูแลระบบอื่น ๆ": "Improve stability and fix pain points before taking on more things to maintain.",
  "แนวคิดเท่านั้น": "Concept only",
  "แชต โทร และอัลบั้มในรูปแบบที่เรียบง่ายขึ้น ยังไม่ได้เริ่มเป็นเวอร์ชันแยก และไม่มีวันที่เปิดตัว": "Chat, calls and albums in a simpler form. It has not started as a separate version and has no launch date.",
  "ยังไม่มีแผนพอร์ต": "No porting plan",
  "มีแอปทางการในแพลตฟอร์มเหล่านั้นอยู่แล้ว จึงยังไม่ใช่ลำดับแรก อาจทบทวนหากได้รับคำขอจำนวนมาก": "Official apps already exist on those platforms, so it is not a priority. It may be reconsidered if there are many requests.",
  "อยากเสนออะไรให้ Liney?": "Got something to suggest for Liney?",
  "เปิด GitHub Issue เพื่อแจ้งปัญหา แชร์ไอเดีย หรือบอกความต้องการได้ — ข้อเสนอไม่ใช่คำสั่งงานหรือการรับประกันว่าจะพัฒนาตาม": "Open a GitHub Issue to report a problem, share an idea or tell us what you need. A suggestion is not a work order or a guarantee that it will be built.",
  "ส่ง Feedback ↗": "Send feedback ↗",
  "แผนพัฒนา Liney สำหรับ Linux สถานะความเสถียร Liney Lite และแพลตฟอร์ม Windows/macOS ที่ยังอยู่ระหว่างพิจารณา": "Liney's development plan for Linux, its stability status, Liney Lite and the Windows/macOS platforms still under consideration.",
  "เบื้องหลังระบบ — Liney": "How it works — Liney",
  "ออกแบบแยกส่วน": "Designed in separate parts",
  "สำหรับ Linux จริง": "for real Linux",
  "ดูการทำงานของ Liney Desktop ตั้งแต่หน้าตาไคลเอนต์ไปจนถึง Engine และการจัดเก็บข้อมูลในเครื่อง ไม่ใช่ตัว LINE Official": "See how Liney Desktop works, from the client's look and feel to the engine and local data storage. This is not LINE Official.",
  "ดูสถาปัตยกรรม ↓": "See the architecture ↓",
  "แอปจริง": "A real app,",
  "ไม่ใช่แค่": "not just a",
  "แท็บเว็บ": "web tab",
  "UI ใช้ React และ Electron ส่วน LINEJS ทำงานใน Bun/TypeScript sidecar พร้อม SQLite สำหรับเก็บข้อมูลในเครื่อง นี่คือโครงสร้างของ Liney Desktop — ไม่ใช่ LINE Official และไม่ใช่ระบบ relay ข้อความกลาง": "The UI uses React and Electron, while LINEJS runs in a Bun/TypeScript sidecar with SQLite for local data. This is the structure of Liney Desktop. It is not LINE Official and not a central message relay.",
  "เปิดดูซอร์สโค้ด ↗": "View the source code ↗",
  "ผ่านไคลเอนต์ที่ไม่เป็นทางการ": "through an unofficial client",
  "แต่ละส่วน": "Each part",
  "มีหน้าที่ของมัน": "has its job",
  "นี่คือภาพรวมจากซอร์สของ Desktop การทำงานจริงขึ้นกับเวอร์ชันของ LINEJS และระบบ Linux ที่ติดตั้ง": "This is an overview taken from the Desktop source. How it behaves in practice depends on the LINEJS version and the installed Linux system.",
  "หน้าตาและการโต้ตอบใช้เว็บเทคโนโลยี โดยฝังอยู่ใน WebView ของระบบ ทำงานบน Chromium ที่ Electron ฝังมาให้": "The look and interaction use web technology, running on the Chromium that Electron bundles.",
  "Engine ทำหน้าที่เชื่อมต่อและประมวลผลข้อความผ่าน LINEJS พร้อมระบบจัดการงานเบื้องหลัง": "The engine connects to LINE and processes messages through LINEJS, with a background job system.",
  "ฐานข้อมูลและคิวข้อความอยู่ในเครื่องของผู้ใช้ ไม่ได้หมายความว่าข้อมูลที่ LINE ให้บริการจะเก็บในเครื่องทั้งหมด": "The database and message queue live on the user's machine. That does not mean all data held by LINE's service is stored locally.",
  "ระบบเสียง การแจ้งเตือน และการจับภาพหน้าจอทำงานร่วมกับ Native API และ Wayland/X11 ตามสภาพแวดล้อม": "Audio, notifications and screen capture work with native APIs and Wayland/X11, depending on the environment.",
  "กำลังพัฒนาอะไร": "What's being built",
  "ต่อจากนี้?": "next?",
  "ดู Roadmap ↗": "See the roadmap ↗",
  "รู้จักสถาปัตยกรรม Liney Desktop: React, Electron, Bun, LINEJS, SQLite, ระบบเสียงและการทำงานบน Linux": "Get to know the Liney Desktop architecture: React, Electron, Bun, LINEJS, SQLite, audio and how it works on Linux.",
  "โครงสร้างการทำงานของ Liney Desktop": "How Liney Desktop is structured",
  "ดาวน์โหลดไฟล์ AppImage แล้วให้สิทธิ์ Execute จากนั้นเปิดแอปได้โดยตรง ไม่ต้องติดตั้งแพ็กเกจลงระบบ": "Download the AppImage, give it Execute permission, then open the app directly. No package needs to be installed on your system.",
  "ใช้ apt ติดตั้งไฟล์ .deb ในโฟลเดอร์ Downloads; apt จะจัดการ dependency ให้ด้วย": "Use apt to install the .deb file from your Downloads folder. apt also handles the dependencies for you.",
  "ตัวอย่างคำสั่งสำหรับ Fedora และดิสโทรที่ใช้ dnf โดยติดตั้งจากไฟล์ .rpm ที่ดาวน์โหลดมา": "Example commands for Fedora and distributions that use dnf, installing from the downloaded .rpm file.",
  "ต้องติดตั้ง Flatpak ไว้ก่อน คำสั่งนี้ติดตั้ง bundle ที่ดาวน์โหลดจาก GitHub Release โดยตรง ไม่ใช่การติดตั้งจาก Flathub": "Flatpak must be installed first. This command installs the bundle downloaded from the GitHub Release directly, not from Flathub.",
  "ตรวจสอบสถาปัตยกรรมด้วยคำสั่ง uname -m": "Check your architecture with the command uname -m",
  "เลือกสถาปัตยกรรมที่ตรงกับผล uname -m และตรวจไฟล์ที่พร้อมดาวน์โหลดด้านล่าง": "Choose the architecture that matches the output of uname -m and check the files available to download below.",
  "ยังไม่พบไฟล์ติดตั้งที่รองรับใน Release นี้": "No supported installer was found in this release yet.",
  "ดาวน์โหลด ↓": "Download ↓",
  "ดูไฟล์ทั้งหมด ↗": "See all files ↗",
  "ตรวจสอบบน GitHub ↗": "Check on GitHub ↗",
  "กำลังรอข้อมูลจาก GitHub": "Waiting for data from GitHub",
  "# ไม่มีคำสั่งติดตั้งสำหรับแพ็กเกจนี้": "# There is no install command for this package",
  "เลือกข้อความแล้วคัดลอก": "Select the text and copy it",
  "คัดลอกแล้ว ✓": "Copied ✓",
  "ตรวจสอบรายชื่อไฟล์จาก GitHub Release แล้ว": "File list checked from the GitHub Release",
  "ดูรุ่นล่าสุดบน GitHub": "See the latest version on GitHub",
  "ไม่สามารถตรวจสอบข้อมูล Release อัตโนมัติ": "Could not check release data automatically",
  "เปิด GitHub Releases เพื่อดูเวอร์ชันและไฟล์ที่เผยแพร่จริง": "Open GitHub Releases to see the versions and files actually published.",
  "# ยังดึงข้อมูลชื่อไฟล์จาก GitHub ไม่สำเร็จ": "# Could not fetch file names from GitHub yet",
  "# เปิด GitHub Releases ดาวน์โหลดไฟล์ก่อน แล้วกลับมาเลือกแพ็กเกจอีกครั้ง": "# Open GitHub Releases, download the file first, then come back and choose the package again",
  "Release {tag} มีไฟล์สำหรับ {arch} เท่านั้น": "Release {tag} only has files for {arch}",
  "ดาวน์โหลด {name} จาก GitHub": "Download {name} from GitHub",
  "{type} — เปิดหน้า GitHub Releases": "{type} — open the GitHub Releases page",
  "ไม่มีไฟล์ {arch} ใน Release นี้": "No {arch} file in this release",
  "# Release {tag} ไม่มีไฟล์ {type} สำหรับ {arch}": "# Release {tag} has no {type} file for {arch}",
  "# เลือกแพ็กเกจที่มีปุ่มดาวน์โหลด หรือเปิด GitHub Releases เพื่อตรวจสอบ": "# Choose a package that has a download button, or open GitHub Releases to check",
  "· ยังไม่มีไฟล์ในรุ่นนี้": "· no file in this version",
  "เผยแพร่ {date}": "Published {date}",
  "ตั้งค่า repositoryUrl ใน website/site-config.js ก่อน": "Set repositoryUrl in website/site-config.js first",
  "เปิดเมนู": "Open menu",
  "ปิดเมนู": "Close menu",
  "เลือกธีมเว็บไซต์": "Choose the site theme",
  "เลือกธีม": "Choose theme",
  "ตามระบบ": "System",
  "สว่าง": "Light",
  "มืด": "Dark",
  "เลือกภาษา": "Choose language",
  "หน้านี้มีเฉพาะภาษาไทย ฉบับภาษาไทยเป็นฉบับที่มีผลทางกฎหมาย": "This page is available in Thai only. The Thai text is the legally binding version."
 },
 "zh-TW": {
  "ข้ามไปยังเนื้อหา": "跳到內容",
  "หน้าแรก": "首頁",
  "ฟีเจอร์": "功能",
  "เบื้องหลัง": "技術架構",
  "ดาวน์โหลด": "下載",
  "อ้าว ไปไหนแล้วเนี่ย": "咦，跑去哪了？",
  "หน้านี้อาจถูกย้ายหรือลบไปแล้ว ลองกลับไปหน้าแรก หรือเปิดหน้าดาวน์โหลด Liney ได้เลย": "此頁面可能已被移動或刪除。請回到首頁，或開啟 Liney 下載頁面。",
  "กลับหน้าแรก ↗": "回到首頁 ↗",
  "ดาวน์โหลด Liney ↓": "下載 Liney ↓",
  "สำรวจ": "探索",
  "เบื้องหลังระบบ": "系統架構",
  "ข้อควรรู้": "注意事項",
  "ติดต่อ": "聯絡",
  "Cytech Team Development · ไม่ใช่ผลิตภัณฑ์จาก LINE / LY Corporation": "Cytech Team Development · 非 LINE / LY Corporation 的產品",
  "ไม่พบหน้านี้ — Liney": "找不到此頁面 — Liney",
  "Liney หน้าแรก": "Liney 首頁",
  "เมนูหลัก": "主選單",
  "ดาวน์โหลดและ FAQ — Liney": "下載與常見問題 — Liney",
  "เอา Liney": "把 Liney",
  "ไปไว้บน": "裝到你的",
  "เลือกแพ็กเกจที่ตรงกับ Linux ของคุณ หน้าเว็บจะดึงเวอร์ชัน ชื่อไฟล์ ขนาด และลิงก์จาก GitHub Release ล่าสุดโดยตรง ปุ่มดาวน์โหลดจะแสดงเฉพาะไฟล์ที่มีอยู่จริงใน Release นั้น": "選擇適合你 Linux 的套件。本頁會直接從最新的 GitHub Release 讀取版本、檔名、大小與連結，且只顯示該版本中實際存在的檔案的下載按鈕。",
  "เลือกแพ็กเกจ ↓": "選擇套件 ↓",
  "ดู GitHub Release ↗": "查看 GitHub Release ↗",
  "กำลังตรวจสอบ...": "檢查中...",
  "กำลังตรวจ GitHub Releases": "正在檢查 GitHub Releases",
  "ดาวน์โหลดจากไฟล์ที่เผยแพร่จริงเท่านั้น": "僅提供實際發佈的檔案下載",
  "เลือกไฟล์ให้ตรง": "選對檔案",
  "กับเครื่องของคุณ": "適合你的電腦",
  "สถาปัตยกรรม CPU": "CPU 架構",
  "เปิด Terminal แล้วพิมพ์": "開啟終端機並輸入",
  "เพื่อดู CPU architecture": "以查看 CPU 架構",
  "กำลังตรวจสอบไฟล์ที่รองรับ…": "正在檢查支援的檔案…",
  "โหลดมาแล้วเปิดใช้ได้เลย เหมาะกับการทดลอง Liney โดยไม่ต้องเพิ่มแพ็กเกจลงระบบ": "下載後即可執行，適合不想在系統安裝套件、只想試用 Liney 的情況。",
  "กำลังตรวจสอบ…": "檢查中…",
  "ดู Release ↗": "查看 Release ↗",
  "แพ็กเกจสำหรับตระกูล Debian ติดตั้งด้วย apt หรือตัวจัดการแพ็กเกจของดิสโทร": "適用於 Debian 系列的套件，可用 apt 或發行版的套件管理員安裝。",
  "สำหรับ Fedora และระบบที่รองรับแพ็กเกจ RPM ดาวน์โหลดแล้วติดตั้งด้วย dnf": "適用於 Fedora 及支援 RPM 套件的系統，下載後以 dnf 安裝。",
  "ไฟล์ .flatpak แบบ bundle จาก GitHub Release ไม่ใช่แอปที่เผยแพร่บน Flathub": "來自 GitHub Release 的 .flatpak 套件包，並非發佈在 Flathub 的應用程式。",
  "Archive แบบพกพา สำหรับผู้ใช้ที่ต้องการจัดการไฟล์และ dependencies ด้วยตัวเอง": "可攜式壓縮檔，適合想自行管理檔案與相依套件的使用者。",
  "ยังไม่มีบน AUR": "AUR 上尚未提供",
  "ขณะนี้ยังไม่มีแพ็กเกจ Arch Linux ที่เผยแพร่บน AUR หรือไฟล์ติดตั้ง Arch ใน GitHub Release จึงยังไม่มีคำสั่ง yay -S liney ที่ใช้งานได้": "目前 AUR 上沒有發佈 Arch Linux 套件，GitHub Release 中也沒有 Arch 安裝檔，因此尚無可用的 yay -S liney 指令。",
  "ยังไม่มีไฟล์ติดตั้ง": "尚無安裝檔",
  "ตรวจสอบ Release ↗": "檢查 Release ↗",
  "ดาวน์โหลดจากแหล่งทางการของโปรเจกต์": "從專案官方來源下載",
  "ปุ่มดาวน์โหลดจะพาไปยังไฟล์ที่แนบอยู่กับ GitHub Release ของ Cytech-Team/Liney โดยตรง หาก Release ใดไม่มีไฟล์ checksum แยก อย่าเข้าใจว่ามี SHA-256 ให้ตรวจสอบแล้ว": "下載按鈕會直接連到 Cytech-Team/Liney GitHub Release 所附的檔案。若某個版本沒有獨立的校驗碼檔案，請勿假設有可供驗證的 SHA-256。",
  "ไม่รู้จะติดตั้งยังไง?": "不知道怎麼安裝？",
  "เอาคำสั่งไปเลย": "直接複製指令",
  "กดปุ่มดาวน์โหลดของแพ็กเกจที่ต้องการ แล้วคัดลอกคำสั่งที่ระบบเติมชื่อไฟล์จาก Release จริงให้โดยอัตโนมัติ คำสั่งตัวอย่างทำงานจากโฟลเดอร์": "按下所需套件的下載按鈕，再複製系統依實際 Release 檔名自動帶入的指令。範例指令需在以下資料夾執行：",
  "คัดลอก": "複製",
  "ดาวน์โหลดไฟล์จากด้านบน แล้วเปิด Terminal ในโฟลเดอร์ที่เก็บไฟล์": "下載上方檔案後，在存放檔案的資料夾開啟終端機。",
  "ติดตั้งเสร็จแล้วทำอะไรต่อ?": "安裝完成後要做什麼？",
  "เปิด Liney → อ่านคำเตือน → เข้าสู่ระบบผ่าน QR หรือ Email ตามโหมดที่รองรับ ก่อนรายงานปัญหาโปรดลบข้อมูลบัญชีและ token ออกจาก log": "開啟 Liney → 閱讀警示 → 依支援的模式以 QR 或電子郵件登入。回報問題前，請先從記錄檔移除帳號資料與 token。",
  "ตรวจสอบก่อน": "先確認",
  "ติดตั้งใช้งาน": "安裝使用",
  "ไม่ใช่ทุก Release ที่มีไฟล์ครบทุกสถาปัตยกรรม ให้ดูเฉพาะตัวเลือกที่หน้าเว็บระบุว่ามีไฟล์พร้อมดาวน์โหลด": "並非每個版本都提供所有架構的檔案，請只選擇本頁標示可下載的選項。",
  "ปัจจุบันยังไม่มีเวอร์ชัน Windows หรือ macOS ที่รองรับ เน้น Linux x86_64 / aarch64 ตามไฟล์ที่เผยแพร่จริง": "目前沒有支援的 Windows 或 macOS 版本，重點為 Linux x86_64 / aarch64，以實際發佈的檔案為準。",
  "ส่วน UI ใช้ Electron และ Chromium ที่รวมมากับตัวแอป": "介面使用 Electron 及隨應用程式附帶的 Chromium。",
  "การโทรและแชร์หน้าจอใช้ Native helper แยกความสามารถของไมค์ กล้อง และ Wayland/X11 การรองรับขึ้นกับอุปกรณ์": "通話與螢幕分享使用原生輔助程式，將麥克風、相機與 Wayland/X11 的能力分開處理，實際支援度取決於你的裝置。",
  "ใช้ Secret Service หรือ KWallet สำหรับ credential หากใช้ไม่ได้จะเป็น session-only เพื่อเลี่ยง plaintext token": "憑證使用 Secret Service 或 KWallet 儲存；若無法使用，則僅於本次工作階段保留，以避免明文 token。",
  "คำถามที่": "大家常問的",
  "คนมักสงสัย": "問題",
  "ดูรายละเอียดเพิ่มเติมในเอกสารและส่งปัญหาที่ทำซ้ำได้ผ่าน GitHub Issues": "更多細節請參閱文件，並透過 GitHub Issues 回報可重現的問題。",
  "แจ้งปัญหา ↗": "回報問題 ↗",
  "Liney เป็นแอป LINE ทางการไหม?": "Liney 是 LINE 官方應用程式嗎？",
  "ไม่ใช่ Liney เป็นไคลเอนต์อิสระ ใช้การเชื่อมต่อที่ไม่เป็นทางการและไม่ได้รับรองโดย LY Corporation การใช้งานอาจมีความเสี่ยงต่อบัญชี": "不是。Liney 是獨立的用戶端，使用非官方連線，未獲 LY Corporation 認可，使用上可能對帳號有風險。",
  "อ่าน Safety Notice": "閱讀安全聲明",
  "ทำไมยังใช้ yay -S liney ไม่ได้?": "為什麼還不能用 yay -S liney？",
  "ในโปรเจกต์มีไฟล์ PKGBUILD แต่ยังไม่ปรากฏว่าเผยแพร่แพ็กเกจบน AUR จริง ใช้ AppImage หรือไฟล์จาก GitHub Releases ก่อน": "專案中有 PKGBUILD，但尚未在 AUR 實際發佈套件。目前請先使用 AppImage 或 GitHub Releases 的檔案。",
  "โทรเสียงและวิดีโอคอลเสถียรหรือยัง?": "語音與視訊通話穩定了嗎？",
  "มีโครงสร้างการโทรเสียง 1:1 แล้ว แต่การรับสายและวิดีโอคอลยังอยู่ในระดับทดลอง ต้องทดสอบด้วยบัญชีจริงเพิ่มเติม": "1:1 語音通話的架構已具備，但接聽來電與視訊通話仍屬實驗性質，需要以真實帳號進一步測試。",
  "Liney Lite หรือ Windows/macOS จะมาเมื่อไร?": "Liney Lite 或 Windows/macOS 版何時推出？",
  "ยังไม่มีกำหนด Liney Lite เป็นเพียงแนวคิดที่พิจารณาอยู่ ส่วนแพลตฟอร์มอื่นยังไม่ใช่เป้าหมายปัจจุบัน": "尚無時程。Liney Lite 僅是考慮中的構想，其他平台目前也不是目標。",
  "ข้อมูล Liney อยู่ที่ไหน?": "Liney 的資料存放在哪裡？",
  "Liney Desktop เก็บข้อมูลใน": "Liney Desktop 的資料儲存在",
  "โดยใช้ SQLite ภายในเครื่อง สำหรับรายละเอียดการจัดการข้อมูลดู": "並使用本機 SQLite。資料處理的詳細說明請見",
  "Liney ไม่ได้สังกัดหรือได้รับการรับรองจาก LY Corporation การใช้โปรโตคอลไม่เป็นทางการอาจขัดกับข้อกำหนดของ LINE และอาจกระทบต่อบัญชีผู้ใช้": "Liney 與 LY Corporation 無隸屬關係，也未獲其認可。使用非官方通訊協定可能違反 LINE 的條款，並可能影響你的帳號。",
  "ดาวน์โหลด Liney สำหรับ Linux: AppImage, DEB, RPM, Flatpak พร้อมลิงก์ตรงจาก GitHub Releases และคู่มือติดตั้ง": "下載適用於 Linux 的 Liney：AppImage、DEB、RPM、Flatpak，附 GitHub Releases 直接連結與安裝指南。",
  "ฟีเจอร์ — Liney บน Linux": "功能 — Linux 上的 Liney",
  "หนึ่งแอป": "一個應用程式",
  "คุยครบเรื่องสำคัญ": "涵蓋重要的聊天需求",
  "สำรวจระบบที่ Liney พัฒนาไปแล้ว พร้อมสถานะความพร้อมตรงไปตรงมา ทั้งฟีเจอร์หลักและส่วนที่ยังอยู่ระหว่างทดลอง": "探索 Liney 目前已開發的系統，並如實標示成熟度，包括核心功能與仍在試驗的部分。",
  "ทดลองใช้บน Linux ↗": "在 Linux 上試用 ↗",
  "ดูรายการฟีเจอร์ ↓": "查看功能清單 ↓",
  "ฟีเจอร์เยอะได้": "功能可以很多，",
  "ไม่ต้องทำให้ชีวิตยาก": "但不必讓生活變複雜",
  "ความสามารถที่มาจากโปรเจกต์จริง ทั้งระบบแชต การจัดเก็บในเครื่อง และส่วนที่กำลังทดลอง แต่ละฟีเจอร์มีสถานะชัดเจน": "來自實際專案的能力，包括聊天系統、本機儲存與仍在試驗的部分，每項功能都有明確狀態。",
  "มีระบบแล้ว": "已具備",
  "แชตต่อได้เลย": "直接接著聊",
  "แชตเดี่ยว กลุ่ม ส่งข้อความ รูปภาพ ไฟล์ สติกเกอร์ และระบบติดตามสถานะส่งข้อความ": "一對一與群組聊天、文字、圖片、檔案、貼圖，以及訊息傳送狀態追蹤。",
  "จาก Linux ถึงเพื่อนทุกคน": "從 Linux 傳給每位朋友",
  "คุยต่อได้แล้ว!": "可以繼續聊了！",
  "คุยกับ Official Account": "與官方帳號對話",
  "แสดง Flex และ Rich Message จากบัญชี LINE OA รวมถึง action ที่ไคลเอนต์รองรับ": "顯示 LINE 官方帳號的 Flex 與 Rich Message，包含用戶端支援的動作。",
  "ข้อความแบบ Flex": "Flex 訊息",
  "การ์ดและข้อความจากบัญชีทางการ": "官方帳號的卡片與訊息",
  "กำลังทดลอง": "實驗中",
  "คุยกันด้วยเสียง": "語音通話",
  "มีระบบโทรเสียง 1:1 และ Native audio helper ส่วนรับสายและวิดีโอคอลยังต้องทดสอบกับบัญชีจริง": "已有 1:1 語音通話與原生音訊輔助程式；接聽來電與視訊通話仍需以真實帳號測試。",
  "ต้องตรวจสอบจริง": "需實際驗證",
  "Album และ Note": "相簿與記事",
  "มีหน้าดูอัลบั้ม รูปภาพ และจัดการ Note ความพร้อมขึ้นอยู่กับ LINEJS และบริการ LINE": "提供相簿、相片與記事管理畫面，成熟度取決於 LINEJS 與 LINE 的服務。",
  "เกิดมาเพื่อ Desktop": "為桌面而生",
  "System Tray, แจ้งเตือน และระบบจับภาพหน้าจอที่เลือก backend ตาม Wayland/X11": "系統匣、通知，以及依 Wayland/X11 選擇後端的螢幕擷取。",
  "เก็บประวัติในเครื่อง": "聊天記錄保存在本機",
  "SQLite, sync state, outbox และ credential wallet เมื่อตัวระบบรองรับ ไม่ต้องพึ่งเซิร์ฟเวอร์ข้อความกลางของ Liney Desktop": "SQLite、同步狀態、寄件匣，以及系統支援時的憑證錢包；不需依賴 Liney Desktop 的中央訊息伺服器。",
  "* สถานะอ้างอิงจากซอร์สของ Liney ไม่ใช่การรับประกันว่าใช้งานได้ครบทุกบัญชีหรือทุกสภาพแวดล้อม Linux": "* 狀態依據 Liney 的原始碼，並不保證在每個帳號或每種 Linux 環境下都能完整運作。",
  "อ่านข้อจำกัดก่อนใช้ ↗": "使用前請閱讀限制 ↗",
  "รู้ก่อนใช้": "使用前須知",
  "ว่าอะไรพร้อมแค่ไหน": "各項功能的成熟度",
  "คำว่า “มีระบบแล้ว” หมายถึงมีการพัฒนาในซอร์ส ไม่ได้เท่ากับผ่านการทดสอบทุกบัญชีหรือทุกดิสโทร": "「已具備」指原始碼中已有實作，並不代表已在所有帳號或所有發行版上測試過。",
  "แชตและระบบพื้นฐาน": "聊天與基礎系統",
  "แชตเดี่ยว/กลุ่ม, การส่งสื่อ, ข้อความ OA, การแจ้งเตือน, SQLite และระบบ sync/outbox": "一對一／群組聊天、傳送媒體、官方帳號訊息、通知、SQLite 與同步／寄件匣系統。",
  "โทรเสียงและอุปกรณ์": "語音通話與裝置",
  "โครงสร้างโทร 1:1 และ Native audio มีแล้ว แต่รับสาย/วิดีโอคอลและความเข้ากันได้กับอุปกรณ์ยังต้องทดสอบจริง": "1:1 通話與原生音訊已就緒，但接聽來電、視訊通話與裝置相容性仍需實測。",
  "ต้องตรวจสอบเพิ่มเติม": "需進一步驗證",
  "อัลบั้มและ Note": "相簿與記事",
  "มีหน้าจอและระบบเรียกข้อมูล แต่การทำงานจริงยังขึ้นกับ LINEJS และบริการ LINE ที่อาจเปลี่ยนแปลงได้": "畫面與資料讀取已具備，但實際運作仍取決於 LINEJS 與可能變動的 LINE 服務。",
  "อยากรู้ว่า Liney": "想知道 Liney",
  "ทำงานยังไง?": "如何運作？",
  "อ่านเบื้องหลังระบบ ↗": "閱讀系統架構 ↗",
  "ฟีเจอร์แชต LINE บน Linux ของ Liney พร้อมสถานะการพัฒนาที่ตรวจสอบได้ และรายละเอียด Calls, Album, Official Account, Native Desktop": "Liney 在 Linux 上的 LINE 聊天功能與可查證的開發狀態，並說明通話、相簿、官方帳號與原生桌面功能。",
  "Liney — LINE บน Linux ที่ไม่ต้องอ้อม": "Liney — 不必繞路的 Linux 版 LINE",
  "LINE บน Linux": "Linux 上的 LINE，",
  "ที่ไม่ต้อง": "不必",
  "อ้อม": "繞路",
  "เดสก์ท็อป LINE client ที่เก็บแชตไว้ในเครื่อง เปิดแล้วเห็นทันที รับข้อความผ่าน push เป็นหลัก และติดตั้งได้จริงบน Linux ที่คุณใช้อยู่": "將聊天記錄保存在本機的桌面版 LINE 用戶端，開啟即可立即看到。主要透過推播接收訊息，並可實際安裝在你使用的 Linux 上。",
  "ดาวน์โหลดสำหรับ Linux": "下載 Linux 版",
  "ดูฟีเจอร์": "查看功能",
  "รุ่นล่าสุด": "最新版本",
  "แชต": "聊天",
  "ค้นหาแชตหรือเพื่อน": "搜尋聊天或朋友",
  "ทั้งหมด": "全部",
  "ยังไม่อ่าน": "未讀",
  "กลุ่ม 5/10 ปี 2569": "5/10 班級群組 2569",
  "@คุณ": "@你",
  "ฝากดูไฟล์ด้วยนะ": "麻煩看一下檔案",
  "นัท": "小納",
  "เดี๋ยวส่งรูปให้": "等一下傳照片給你",
  "ครู": "老師",
  "ครูอร": "Orn 老師",
  "ขอบคุณค่ะ": "謝謝",
  "สรุปบทที่ 4 แล้ว": "第 4 章已整理完",
  "เมื่อวาน": "昨天",
  "5 คน · กำลังใช้งาน": "5 人 · 在線中",
  "วันนี้": "今天",
  "น": "納",
  "สรุปงานไว้ใน": "我把摘要放在",
  "แล้วนะ": "了喔",
  "เห็นแล้ว ขอบคุณ!": "看到了，謝謝！",
  "12:39 · อ่านแล้ว": "12:39 · 已讀",
  "ป": "帕",
  "ปอ": "小帕",
  "ส่งรูปให้แล้ว": "照片傳給你了",
  "2 รูป": "2 張照片",
  "ส่งข้อความ…": "傳送訊息…",
  "ข้อมูลอยู่ในเครื่อง": "資料保存在本機",
  "01 / ทำไม Liney": "01 / 為什麼選 Liney",
  "แชตที่อยู่กับคุณ": "與你同在的聊天",
  "ไม่ใช่แค่แท็บในเบราว์เซอร์": "不只是瀏覽器分頁",
  "Liney เป็นเดสก์ท็อปแอปจริง ไม่ใช่เว็บห่อหน้าต่าง — และเลือกเส้นทางข้อมูลที่ทำให้แชตเปิดได้เร็วทุกครั้ง": "Liney 是真正的桌面應用程式，而不是包在視窗裡的網頁，並採用讓聊天每次都能快速開啟的資料路徑。",
  "ข้อมูลอยู่กับเครื่องคุณ": "資料留在你的電腦",
  "แชต ประวัติ และมีเดียถูกแคชใน SQLite เปิดแอปแล้วเห็นทันที ไม่ต้องรอโหลดใหม่จากศูนย์ทุกครั้ง": "聊天、記錄與媒體快取在 SQLite 中，開啟應用程式即可立即看到，不必每次從頭重新載入。",
  "หน้าตาแบบเดสก์ท็อปจริง": "真正的桌面體驗",
  "คีย์บอร์ด เมนูคลิกขวา ลากไฟล์ และหน้าต่างดูภาพแยก — ใช้เมาส์และคีย์บอร์ดได้เต็มที่เหมือนแอปอื่นบนเดสก์ท็อป": "鍵盤操作、右鍵選單、拖放檔案與獨立的圖片檢視視窗，滑鼠與鍵盤的使用方式就像其他桌面應用程式。",
  "Push ก่อน polling สำรอง": "先推播，輪詢備援",
  "รับข้อความผ่าน LINE push เป็นหลัก ถ้า transport สะดุดจะสลับไป polling ให้เอง โดยไม่ปล่อยให้แชตหยุดนิ่ง": "主要透過 LINE 推播接收訊息；若傳輸中斷，會自動切換為輪詢，避免聊天停擺。",
  "02 / เบื้องหลัง": "02 / 技術架構",
  "แยกชั้นให้ชัด": "清楚分層",
  "เพื่อให้ซ่อมได้จริง": "才能真正修得動",
  "UI, engine และข้อมูลในเครื่องแยกจากกันชัดเจน ทำให้เปลี่ยนหรือซ่อมส่วนใดส่วนหนึ่งได้โดยไม่ลากทั้งแอปไปด้วย": "介面、引擎與本機資料明確分離，因此可以更動或修復其中一部分，而不必牽動整個應用程式。",
  "หน้าต่างเดสก์ท็อปและ UI ที่ใช้ร่วมกับเว็บ build เดิม": "桌面視窗，以及與既有網頁版共用的介面。",
  "engine ทำงานในโปรเซสแยก พร้อม adapter กัน LINEJS หลุดออกมาที่ UI": "引擎在獨立的處理程序中執行，並以轉接層避免 LINEJS 洩漏到介面。",
  "SQLite ในเครื่อง": "本機 SQLite",
  "แหล่งข้อมูลหลักของแชตที่แคชไว้ เปิดแล้วอ่านได้แม้เน็ตไม่พร้อม": "已快取聊天的主要資料來源，即使網路不通也能閱讀。",
  "อ่านสถาปัตยกรรมทั้งหมด": "閱讀完整架構",
  "03 / ติดตั้ง": "03 / 安裝",
  "ติดตั้งในไม่กี่นาที": "幾分鐘即可安裝",
  "บน Linux ที่คุณใช้": "在你使用的 Linux 上",
  "เลือกแพ็กเกจที่ตรงกับระบบของคุณ ไฟล์ทุกตัวมาจาก GitHub Releases ที่ลงนามและตรวจสอบแล้ว ไม่ต้องติดตั้ง Node.js หรือ LINEJS เอง": "選擇符合你系統的套件。所有檔案皆來自 GitHub Releases，不需自行安裝 Node.js 或 LINEJS。",
  "ดู Releases ทั้งหมด": "查看所有 Releases",
  "ดาวน์โหลด Liney": "下載 Liney",
  "ดูก่อนว่ามีอะไรบ้าง": "先看看有什麼",
  "04 / เริ่มใช้งาน": "04 / 開始使用",
  "มี Linux ก็มี Liney": "有 Linux，就有 Liney",
  "ลองใช้ แชร์ความคิดเห็น และช่วยกันทำให้การแชตบน Linux ดีขึ้น": "試用、分享意見，一起讓 Linux 上的聊天更好用。",
  "โปรเจกต์อิสระ เปิดซอร์สให้ตรวจสอบได้": "獨立專案，原始碼公開供檢視。",
  "ดาวน์โหลดเลย": "立即下載",
  "แจ้งปัญหา / เสนอไอเดีย": "回報問題／提出想法",
  "ควรรู้ก่อนใช้งาน": "使用前請先了解",
  "Liney เป็นไคลเอนต์อิสระ ไม่เกี่ยวข้องกับหรือได้รับการรับรองจาก LY Corporation การใช้โปรโตคอลที่ไม่เป็นทางการอาจขัดกับข้อกำหนดของ LINE และมีความเสี่ยงต่อบัญชี": "Liney 是獨立的用戶端，與 LY Corporation 無關，也未獲其認可。使用非官方通訊協定可能違反 LINE 的條款，並使帳號面臨風險。",
  "อ่าน Safety Notice ↗": "閱讀安全聲明 ↗",
  "Liney — LINE client สำหรับ Linux ที่เก็บข้อมูลในเครื่อง เปิดแล้วเห็นแชตทันที พร้อม PUSH เป็นหลักและ polling สำรอง ดาวน์โหลด AppImage, DEB, RPM หรือ Flatpak จาก GitHub Releases จริง": "Liney — 將資料保存在本機的 Linux 版 LINE 用戶端，開啟即可看到聊天，以推播為主、輪詢為輔。可從 GitHub Releases 下載 AppImage、DEB、RPM 或 Flatpak。",
  "เดสก์ท็อป LINE client สำหรับ Linux ที่ออกแบบจากคนใช้ Linux จริง — local-first, push-first และติดตั้งได้จริง": "為 Linux 使用者量身設計的桌面版 LINE 用戶端：本機優先、推播優先，而且真的能安裝。",
  "เพื่อน": "朋友",
  "โทร": "通話",
  "ตั้งค่า": "設定",
  "แพ็กเกจ Liney พร้อมตัวเลือก AppImage, DEB, RPM และ Flatpak": "提供 AppImage、DEB、RPM 與 Flatpak 的 Liney 套件",
  "TLL-1.0 คือใบอนุญาตเฉพาะของ Liney สำหรับการใช้และแจกจ่ายซอร์สโค้ด โดยมีเงื่อนไขเรื่องการเปิดเผยซอร์สส่วนที่ดัดแปลงและการใช้แบรนด์": "TLL-1.0 是 Liney 專屬的授權條款，規範原始碼的使用與散布，並對修改後原始碼的公開與品牌使用設有條件。",
  "ในหน้านี้": "本頁內容",
  "การแจกจ่าย": "散布",
  "ทำทีละอย่าง": "一次做好一件事，",
  "ให้มันดีจริง": "並且做到真正好用",
  "พื้นที่รวบรวมทิศทางการพัฒนาของ Liney อย่างชัดเจน ระหว่างสิ่งที่กำลังโฟกัสกับไอเดียที่ยังไม่ได้ตกลงหรือประกาศเปิดตัว": "集中呈現 Liney 發展方向的地方，清楚區分目前專注的事項與尚未決定或公布的構想。",
  "ดูแผนพัฒนา ↓": "查看開發計畫 ↓",
  "เสนอความคิดเห็น ↗": "提供意見 ↗",
  "ของดีต้องค่อย ๆ": "好東西要慢慢",
  "ทำให้มันดีจริง": "才能做到真正好",
  "Liney ยังอยู่ระหว่างพัฒนา เราแยกระหว่างสิ่งที่ทำอยู่ กับสิ่งที่เป็นเพียงไอเดียจากชุมชนให้ชัดเจน": "Liney 仍在開發中。我們清楚區分正在進行的工作，以及僅來自社群的構想。",
  "การซิงก์ที่เชื่อถือได้ ประสิทธิภาพ การโทร และรายละเอียด UX": "可靠的同步、效能、通話與使用體驗細節",
  "โฟกัสตอนนี้": "目前重點",
  "แนวคิดเวอร์ชันเน้น Chat, Calls และ Albums ยังไม่มีรุ่นที่เปิดให้ใช้งาน": "以聊天、通話與相簿為主的版本目前僅是構想，尚無可使用的版本。",
  "กำลังพิจารณา": "考慮中",
  "ยังไม่มีแผนพอร์ตตอนนี้ อาจทบทวนหากมีความต้องการจากชุมชนเพียงพอ": "目前沒有移植計畫，若社群有足夠需求才會重新評估。",
  "ยังไม่กำหนด": "未定",
  "รับฟังชุมชน": "傾聽社群",
  "แต่ไม่ใช่คำสัญญา": "但這不是承諾",
  "ทิศทางอาจเปลี่ยนได้ตามปัญหาที่พบจริง ความพร้อมของเทคโนโลยี และความต้องการจากผู้ใช้งาน": "方向可能依實際發現的問題、技術成熟度與使用者需求而調整。",
  "เป้าหมายหลัก": "主要目標",
  "เพิ่มเสถียรภาพและแก้จุดติดขัดก่อนเพิ่มภาระดูแลระบบอื่น ๆ": "先提升穩定性並解決卡關之處，再增加其他需要維護的項目。",
  "แนวคิดเท่านั้น": "僅為構想",
  "แชต โทร และอัลบั้มในรูปแบบที่เรียบง่ายขึ้น ยังไม่ได้เริ่มเป็นเวอร์ชันแยก และไม่มีวันที่เปิดตัว": "以更精簡的形式提供聊天、通話與相簿。尚未開始成為獨立版本，也沒有發佈日期。",
  "ยังไม่มีแผนพอร์ต": "沒有移植計畫",
  "มีแอปทางการในแพลตฟอร์มเหล่านั้นอยู่แล้ว จึงยังไม่ใช่ลำดับแรก อาจทบทวนหากได้รับคำขอจำนวนมาก": "這些平台已有官方應用程式，因此不是優先事項；若有大量需求才會重新評估。",
  "อยากเสนออะไรให้ Liney?": "想對 Liney 提出什麼建議嗎？",
  "เปิด GitHub Issue เพื่อแจ้งปัญหา แชร์ไอเดีย หรือบอกความต้องการได้ — ข้อเสนอไม่ใช่คำสั่งงานหรือการรับประกันว่าจะพัฒนาตาม": "請開啟 GitHub Issue 回報問題、分享想法或說明需求。建議並非工作指令，也不保證一定會開發。",
  "ส่ง Feedback ↗": "傳送意見 ↗",
  "แผนพัฒนา Liney สำหรับ Linux สถานะความเสถียร Liney Lite และแพลตฟอร์ม Windows/macOS ที่ยังอยู่ระหว่างพิจารณา": "Liney 在 Linux 上的開發計畫、穩定性狀態、Liney Lite，以及仍在評估中的 Windows/macOS 平台。",
  "เบื้องหลังระบบ — Liney": "系統架構 — Liney",
  "ออกแบบแยกส่วน": "模組化設計",
  "สำหรับ Linux จริง": "為真正的 Linux 而生",
  "ดูการทำงานของ Liney Desktop ตั้งแต่หน้าตาไคลเอนต์ไปจนถึง Engine และการจัดเก็บข้อมูลในเครื่อง ไม่ใช่ตัว LINE Official": "了解 Liney Desktop 的運作方式，從用戶端介面到引擎與本機資料儲存。這不是 LINE 官方產品。",
  "ดูสถาปัตยกรรม ↓": "查看架構 ↓",
  "แอปจริง": "真正的應用程式，",
  "ไม่ใช่แค่": "不只是",
  "แท็บเว็บ": "網頁分頁",
  "UI ใช้ React และ Electron ส่วน LINEJS ทำงานใน Bun/TypeScript sidecar พร้อม SQLite สำหรับเก็บข้อมูลในเครื่อง นี่คือโครงสร้างของ Liney Desktop — ไม่ใช่ LINE Official และไม่ใช่ระบบ relay ข้อความกลาง": "介面使用 React 與 Electron，LINEJS 則在 Bun/TypeScript sidecar 中執行，並以 SQLite 儲存本機資料。這是 Liney Desktop 的結構，不是 LINE 官方，也不是中央訊息轉送系統。",
  "เปิดดูซอร์สโค้ด ↗": "查看原始碼 ↗",
  "ผ่านไคลเอนต์ที่ไม่เป็นทางการ": "透過非官方用戶端",
  "แต่ละส่วน": "每個部分",
  "มีหน้าที่ของมัน": "各司其職",
  "นี่คือภาพรวมจากซอร์สของ Desktop การทำงานจริงขึ้นกับเวอร์ชันของ LINEJS และระบบ Linux ที่ติดตั้ง": "這是根據 Desktop 原始碼整理的概覽，實際行為取決於 LINEJS 版本與所安裝的 Linux 系統。",
  "หน้าตาและการโต้ตอบใช้เว็บเทคโนโลยี โดยฝังอยู่ใน WebView ของระบบ ทำงานบน Chromium ที่ Electron ฝังมาให้": "外觀與互動採用網頁技術，並執行於 Electron 內建的 Chromium 上。",
  "Engine ทำหน้าที่เชื่อมต่อและประมวลผลข้อความผ่าน LINEJS พร้อมระบบจัดการงานเบื้องหลัง": "引擎透過 LINEJS 連線並處理訊息，並具備背景工作管理系統。",
  "ฐานข้อมูลและคิวข้อความอยู่ในเครื่องของผู้ใช้ ไม่ได้หมายความว่าข้อมูลที่ LINE ให้บริการจะเก็บในเครื่องทั้งหมด": "資料庫與訊息佇列位於使用者的電腦上，但這並不表示 LINE 服務端的所有資料都會存放在本機。",
  "ระบบเสียง การแจ้งเตือน และการจับภาพหน้าจอทำงานร่วมกับ Native API และ Wayland/X11 ตามสภาพแวดล้อม": "音訊、通知與螢幕擷取會依環境搭配原生 API 與 Wayland/X11。",
  "กำลังพัฒนาอะไร": "正在開發什麼",
  "ต่อจากนี้?": "接下來？",
  "ดู Roadmap ↗": "查看 Roadmap ↗",
  "รู้จักสถาปัตยกรรม Liney Desktop: React, Electron, Bun, LINEJS, SQLite, ระบบเสียงและการทำงานบน Linux": "認識 Liney Desktop 架構：React、Electron、Bun、LINEJS、SQLite、音訊系統與在 Linux 上的運作方式。",
  "โครงสร้างการทำงานของ Liney Desktop": "Liney Desktop 的運作結構",
  "ดาวน์โหลดไฟล์ AppImage แล้วให้สิทธิ์ Execute จากนั้นเปิดแอปได้โดยตรง ไม่ต้องติดตั้งแพ็กเกจลงระบบ": "下載 AppImage 並賦予執行權限後即可直接開啟應用程式，不需要在系統中安裝套件。",
  "ใช้ apt ติดตั้งไฟล์ .deb ในโฟลเดอร์ Downloads; apt จะจัดการ dependency ให้ด้วย": "使用 apt 安裝 Downloads 資料夾中的 .deb 檔，apt 也會一併處理相依套件。",
  "ตัวอย่างคำสั่งสำหรับ Fedora และดิสโทรที่ใช้ dnf โดยติดตั้งจากไฟล์ .rpm ที่ดาวน์โหลดมา": "適用於 Fedora 與使用 dnf 的發行版範例指令，從下載的 .rpm 檔安裝。",
  "ต้องติดตั้ง Flatpak ไว้ก่อน คำสั่งนี้ติดตั้ง bundle ที่ดาวน์โหลดจาก GitHub Release โดยตรง ไม่ใช่การติดตั้งจาก Flathub": "需先安裝 Flatpak。此指令直接安裝從 GitHub Release 下載的套件包，而非從 Flathub 安裝。",
  "ตรวจสอบสถาปัตยกรรมด้วยคำสั่ง uname -m": "使用 uname -m 指令確認架構",
  "เลือกสถาปัตยกรรมที่ตรงกับผล uname -m และตรวจไฟล์ที่พร้อมดาวน์โหลดด้านล่าง": "請選擇與 uname -m 結果相符的架構，並檢查下方可下載的檔案。",
  "ยังไม่พบไฟล์ติดตั้งที่รองรับใน Release นี้": "此 Release 中尚未找到支援的安裝檔。",
  "ดาวน์โหลด ↓": "下載 ↓",
  "ดูไฟล์ทั้งหมด ↗": "查看所有檔案 ↗",
  "ตรวจสอบบน GitHub ↗": "在 GitHub 上查看 ↗",
  "กำลังรอข้อมูลจาก GitHub": "等待 GitHub 的資料",
  "# ไม่มีคำสั่งติดตั้งสำหรับแพ็กเกจนี้": "# 此套件沒有安裝指令",
  "เลือกข้อความแล้วคัดลอก": "請選取文字後複製",
  "คัดลอกแล้ว ✓": "已複製 ✓",
  "ตรวจสอบรายชื่อไฟล์จาก GitHub Release แล้ว": "已檢查 GitHub Release 的檔案清單",
  "ดูรุ่นล่าสุดบน GitHub": "在 GitHub 查看最新版本",
  "ไม่สามารถตรวจสอบข้อมูล Release อัตโนมัติ": "無法自動檢查 Release 資料",
  "เปิด GitHub Releases เพื่อดูเวอร์ชันและไฟล์ที่เผยแพร่จริง": "請開啟 GitHub Releases 查看實際發佈的版本與檔案。",
  "# ยังดึงข้อมูลชื่อไฟล์จาก GitHub ไม่สำเร็จ": "# 尚無法從 GitHub 取得檔名",
  "# เปิด GitHub Releases ดาวน์โหลดไฟล์ก่อน แล้วกลับมาเลือกแพ็กเกจอีกครั้ง": "# 請先開啟 GitHub Releases 下載檔案，再回來重新選擇套件",
  "Release {tag} มีไฟล์สำหรับ {arch} เท่านั้น": "Release {tag} 僅提供 {arch} 的檔案",
  "ดาวน์โหลด {name} จาก GitHub": "從 GitHub 下載 {name}",
  "{type} — เปิดหน้า GitHub Releases": "{type} — 開啟 GitHub Releases 頁面",
  "ไม่มีไฟล์ {arch} ใน Release นี้": "此 Release 沒有 {arch} 檔案",
  "# Release {tag} ไม่มีไฟล์ {type} สำหรับ {arch}": "# Release {tag} 沒有適用於 {arch} 的 {type} 檔案",
  "# เลือกแพ็กเกจที่มีปุ่มดาวน์โหลด หรือเปิด GitHub Releases เพื่อตรวจสอบ": "# 請選擇有下載按鈕的套件，或開啟 GitHub Releases 確認",
  "· ยังไม่มีไฟล์ในรุ่นนี้": "· 此版本尚無檔案",
  "เผยแพร่ {date}": "發佈於 {date}",
  "ตั้งค่า repositoryUrl ใน website/site-config.js ก่อน": "請先在 website/site-config.js 設定 repositoryUrl",
  "เปิดเมนู": "開啟選單",
  "ปิดเมนู": "關閉選單",
  "เลือกธีมเว็บไซต์": "選擇網站主題",
  "เลือกธีม": "選擇主題",
  "ตามระบบ": "跟隨系統",
  "สว่าง": "淺色",
  "มืด": "深色",
  "เลือกภาษา": "選擇語言",
  "หน้านี้มีเฉพาะภาษาไทย ฉบับภาษาไทยเป็นฉบับที่มีผลทางกฎหมาย": "本頁僅提供泰文版本，泰文版本為具法律效力的版本。"
 }
};
  var LANGS = [
    { code: "th", label: "ไทย", locale: "th-TH" },
    { code: "en", label: "English", locale: "en-US" },
    { code: "zh-TW", label: "繁體中文", locale: "zh-TW" }
  ];
  var STORAGE_KEY = "liney.site.lang";
  var THAI = /[฀-๿]/;
  var LEGAL_PAGE = /(?:^|\/)(privacy|terms|license|notice)(?:\.html)?$/;
  var ATTRIBUTES = ["aria-label", "alt", "title", "content"];
  var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEXTAREA: 1 };

  var current = "th";
  var originalText = new WeakMap();
  var originalAttr = new WeakMap();
  var observer = null;
  var applying = false;

  function normalize(text) {
    return String(text).replace(/\s+/g, " ").trim();
  }

  function lookup(thai) {
    if (current === "th") return null;
    var table = DATA[current];
    if (!table) return null;
    var key = normalize(thai);
    return Object.prototype.hasOwnProperty.call(table, key) ? table[key] : null;
  }

  function fill(text, vars) {
    if (!vars) return text;
    return text.replace(/\{(\w+)\}/g, function (match, name) {
      return Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match;
    });
  }

  // Translate a Thai template (optionally with {name} placeholders) at call time.
  function lineyT(thai, vars) {
    var hit = lookup(thai);
    return fill(hit === null ? thai : hit, vars);
  }

  function detect() {
    var saved = null;
    try { saved = window.localStorage.getItem(STORAGE_KEY); } catch { saved = null; }
    if (saved && LANGS.some(function (item) { return item.code === saved; })) return saved;
    var prefs = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || "en"]);
    for (var i = 0; i < prefs.length; i++) {
      var tag = String(prefs[i]).toLowerCase();
      if (tag.indexOf("th") === 0) return "th";
      if (tag.indexOf("zh") === 0) return "zh-TW";
      if (tag.indexOf("en") === 0) return "en";
    }
    return "en";
  }

  function translateTextNode(node) {
    if (!node.parentElement || SKIP_TAGS[node.parentElement.tagName]) return;
    var stored = originalText.get(node);
    var source = stored !== undefined && node.nodeValue === stored.translated ? stored.thai : node.nodeValue;
    if (!THAI.test(source)) return;
    if (current === "th") {
      if (stored !== undefined && node.nodeValue === stored.translated) node.nodeValue = stored.thai;
      return;
    }
    var hit = lookup(source);
    if (hit === null) return;
    var lead = source.match(/^\s*/)[0];
    var trail = source.match(/\s*$/)[0];
    var translated = lead + hit + trail;
    originalText.set(node, { thai: source, translated: translated });
    if (node.nodeValue !== translated) node.nodeValue = translated;
  }

  function translateAttributes(element) {
    ATTRIBUTES.forEach(function (name) {
      if (!element.hasAttribute || !element.hasAttribute(name)) return;
      var value = element.getAttribute(name);
      var stored = originalAttr.get(element) || {};
      var entry = stored[name];
      var source = entry && value === entry.translated ? entry.thai : value;
      if (!THAI.test(source)) return;
      if (current === "th") {
        if (entry && value === entry.translated) element.setAttribute(name, entry.thai);
        return;
      }
      var hit = lookup(source);
      if (hit === null) return;
      stored[name] = { thai: source, translated: hit };
      originalAttr.set(element, stored);
      if (value !== hit) element.setAttribute(name, hit);
    });
  }

  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { translateTextNode(root); return; }
    if (root.nodeType !== 1) return;
    if (SKIP_TAGS[root.tagName]) return;
    translateAttributes(root);
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, null);
    var node = walker.nextNode();
    while (node) {
      if (node.nodeType === 3) translateTextNode(node);
      else if (!SKIP_TAGS[node.tagName]) translateAttributes(node);
      node = walker.nextNode();
    }
  }

  function applyDocument() {
    applying = true;
    try {
      var info = LANGS.filter(function (item) { return item.code === current; })[0];
      document.documentElement.setAttribute("lang", current === "zh-TW" ? "zh-Hant" : current);
      walk(document.head);
      walk(document.body);
      var title = document.querySelector("title");
      if (title) walk(title);
      updateLegalNotice();
      var select = document.getElementById("liney-lang-select");
      if (select) select.value = current;
      document.documentElement.setAttribute("data-site-locale", info ? info.locale : "th-TH");
    } finally {
      if (observer) observer.takeRecords();
      applying = false;
    }
  }

  function updateLegalNotice() {
    var existing = document.getElementById("liney-legal-lang-notice");
    var isLegal = LEGAL_PAGE.test(location.pathname.replace(/\/$/, ""));
    if (!isLegal || current === "th") {
      if (existing) existing.remove();
      return;
    }
    var main = document.getElementById("main-content") || document.querySelector("main");
    if (!main) return;
    if (!existing) {
      existing = document.createElement("p");
      existing.id = "liney-legal-lang-notice";
      existing.className = "legal-lang-notice";
      existing.setAttribute("role", "note");
      main.insertBefore(existing, main.firstChild);
    }
    existing.textContent = lineyT("หน้านี้มีเฉพาะภาษาไทย ฉบับภาษาไทยเป็นฉบับที่มีผลทางกฎหมาย");
  }

  function setLanguage(code, persist) {
    if (!LANGS.some(function (item) { return item.code === code; })) code = "th";
    current = code;
    if (persist) {
      try { window.localStorage.setItem(STORAGE_KEY, code); } catch { /* storage disabled */ }
    }
    applyDocument();
    document.dispatchEvent(new CustomEvent("liney:langchange", { detail: { lang: code } }));
  }

  function buildPicker() {
    var shell = document.querySelector(".nav-shell");
    if (!shell || document.getElementById("liney-lang-select")) return;
    var wrap = document.createElement("label");
    wrap.className = "lang-picker";
    var text = document.createElement("span");
    text.className = "visually-hidden";
    text.textContent = "เลือกภาษา";
    var select = document.createElement("select");
    select.id = "liney-lang-select";
    select.setAttribute("aria-label", "เลือกภาษา");
    LANGS.forEach(function (item) {
      var option = document.createElement("option");
      option.value = item.code;
      option.textContent = item.label;
      select.appendChild(option);
    });
    select.addEventListener("change", function () { setLanguage(select.value, true); });
    wrap.appendChild(text);
    wrap.appendChild(select);
    var theme = shell.querySelector(".theme-picker");
    if (theme) shell.insertBefore(wrap, theme);
    else shell.appendChild(wrap);
  }

  function observe() {
    if (typeof MutationObserver !== "function") return;
    observer = new MutationObserver(function (records) {
      if (applying || current === "th") return;
      applying = true;
      try {
        records.forEach(function (record) {
          if (record.type === "characterData") translateTextNode(record.target);
          else if (record.type === "attributes") translateAttributes(record.target);
          else record.addedNodes.forEach(function (node) { walk(node); });
        });
      } finally {
        // Drop the records our own writes produced, otherwise they re-trigger this callback forever.
        observer.takeRecords();
        applying = false;
      }
    });
    observer.observe(document.documentElement, {
      subtree: true, childList: true, characterData: true,
      attributes: true, attributeFilter: ATTRIBUTES
    });
  }

  window.lineyT = lineyT;
  window.lineyLocale = function () {
    var info = LANGS.filter(function (item) { return item.code === current; })[0];
    return info ? info.locale : "th-TH";
  };

  // Decide the language before first paint where possible, then build the picker once the header exists.
  current = detect();
  function start() {
    buildPicker();
    observe();
    applyDocument();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
