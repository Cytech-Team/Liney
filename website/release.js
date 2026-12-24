/* Liney public release metadata: only assets attached to the published GitHub Release are offered. */
(function () {
  "use strict";

  function L(thai, vars) {
    return typeof window.lineyT === "function" ? window.lineyT(thai, vars) : String(thai).replace(/\{(\w+)\}/g, function (m, k) { return vars && k in vars ? vars[k] : m; });
  }

  var siteConfig = window.LINEY_SITE_CONFIG || {};
  var flathubAppId = siteConfig.flathubAppId || "dev.cytechteam.Liney";
  var flathubUrl = typeof siteConfig.flathubUrl === "string" ? siteConfig.flathubUrl.trim() : "";
  var flathubEnabled = flathubUrl.length > 0;
  var state = "";
  var repository = "Cytech-Team/Liney";
  var latestUrl = "https://github.com/" + repository + "/releases/latest";
  var apiUrl = "https://api.github.com/repos/" + repository + "/releases/latest";
  var release = null;
  var archSelect = document.getElementById("release-arch");
  var installTab = "AppImage";
  var packageTypes = {
    AppImage: { extension: ".appimage" },
    deb: { extension: ".deb" },
    rpm: { extension: ".rpm" },
    flatpak: { extension: ".flatpak" },
    "tar.gz": { extension: ".tar.gz" }
  };
  var installation = {
    AppImage: { title: "AppImage", description: "ดาวน์โหลดไฟล์ AppImage แล้วให้สิทธิ์ Execute จากนั้นเปิดแอปได้โดยตรง ไม่ต้องติดตั้งแพ็กเกจลงระบบ" },
    deb: { title: "DEB · Debian / Ubuntu", description: "ใช้ apt ติดตั้งไฟล์ .deb ในโฟลเดอร์ Downloads; apt จะจัดการ dependency ให้ด้วย" },
    rpm: { title: "RPM · Fedora", description: "ตัวอย่างคำสั่งสำหรับ Fedora และดิสโทรที่ใช้ dnf โดยติดตั้งจากไฟล์ .rpm ที่ดาวน์โหลดมา" },
    flatpak: { title: "Flatpak bundle", description: "ต้องติดตั้ง Flatpak ไว้ก่อน คำสั่งนี้ติดตั้ง bundle ที่ดาวน์โหลดจาก GitHub Release โดยตรง ไม่ใช่การติดตั้งจาก Flathub" },
    flathub: { title: "Flathub", description: "ติดตั้งจาก Flathub ร้านค้า Flatpak ทางการ พร้อมอัปเดตผ่าน Flathub" }
  };
  var supportedArchitectures = ["x86_64", "aarch64"];

  function setText(selector, value) {
    document.querySelectorAll(selector).forEach(function (node) {
      node.textContent = value;
    });
  }

  function getArch() {
    return archSelect ? archSelect.value : "x86_64";
  }

  function architectureAliases(arch) {
    return arch === "x86_64" ? ["x86_64", "amd64"] : ["aarch64", "arm64"];
  }

  function hasArchitecture(name, arch) {
    var stem = name.replace(/\.(?:appimage|deb|rpm|flatpak|tar\.gz)$/i, "");
    var match = stem.match(/(?:^|[-_])(x86_64|amd64|aarch64|arm64)(?:$|[-_])/i);
    return Boolean(match && architectureAliases(arch).indexOf(match[1].toLowerCase()) !== -1);
  }

  function toSize(bytes) {
    return (bytes / 1048576).toFixed(1) + " MiB";
  }

  function findAsset(type, arch) {
    if (!release || !packageTypes[type]) return null;
    var version = String(release.tag_name || "").replace(/^v/, "").toLowerCase();
    var extension = packageTypes[type].extension;
    return release.assets.find(function (asset) {
      var name = String(asset.name || "");
      var lowerName = name.toLowerCase();
      return lowerName.indexOf("-" + version + "-") !== -1 &&
        lowerName.endsWith(extension) &&
        hasArchitecture(name, arch) &&
        asset.state === "uploaded" &&
        asset.size > 0 &&
        typeof asset.browser_download_url === "string" &&
        asset.browser_download_url.indexOf("https://github.com/" + repository + "/releases/download/") === 0;
    }) || null;
  }

  function hasAnyAsset(type, arch) {
    return Boolean(findAsset(type, arch));
  }

  function hasAnyReleaseAsset(type) {
    return supportedArchitectures.some(function (arch) {
      return hasAnyAsset(type, arch);
    });
  }

  function renderArchitectureOptions() {
    if (!archSelect) return;
    var available = [];

    Array.prototype.forEach.call(archSelect.options, function (option) {
      if (!option.dataset.originalLabel) option.dataset.originalLabel = option.textContent;
      var exists = !release || supportedArchitectures.indexOf(option.value) === -1 || supportedArchitectures.some(function (arch) {
        return arch === option.value && Object.keys(packageTypes).some(function (type) {
          return hasAnyAsset(type, arch);
        });
      });
      option.disabled = Boolean(release && !exists);
      option.textContent = option.dataset.originalLabel + (release && !exists ? " " + L("· ยังไม่มีไฟล์ในรุ่นนี้") : "");
      if (release && exists && supportedArchitectures.indexOf(option.value) !== -1) available.push(option.value);
    });

    if (release && archSelect.selectedOptions.length && archSelect.selectedOptions[0].disabled && available.length) {
      archSelect.value = available[0];
    }

    var hint = document.getElementById("release-arch-hint");
    if (hint) {
      if (!release) {
        hint.textContent = L("ตรวจสอบสถาปัตยกรรมด้วยคำสั่ง uname -m");
      } else if (available.length === 1) {
        hint.textContent = L("Release {tag} มีไฟล์สำหรับ {arch} เท่านั้น", { tag: release.tag_name, arch: available[0] });
      } else if (available.length > 1) {
        hint.textContent = L("เลือกสถาปัตยกรรมที่ตรงกับผล uname -m และตรวจไฟล์ที่พร้อมดาวน์โหลดด้านล่าง");
      } else {
        hint.textContent = L("ยังไม่พบไฟล์ติดตั้งที่รองรับใน Release นี้");
      }
    }
  }

  function renderCards() {
    document.querySelectorAll("[data-package]").forEach(function (card) {
      var type = card.dataset.package;
      var link = card.querySelector("[data-asset-link]");
      var size = card.querySelector("[data-asset-size]");
      var asset = findAsset(type, getArch());
      if (!link || !size) return;

      if (type === "tar.gz") {
        card.style.display = release && hasAnyReleaseAsset(type) ? "" : "none";
      }

      if (asset) {
        link.href = asset.browser_download_url;
        link.textContent = L("ดาวน์โหลด ↓");
        link.setAttribute("download", asset.name);
        link.setAttribute("aria-label", L("ดาวน์โหลด {name} จาก GitHub", { name: asset.name }));
        link.classList.remove("is-disabled");
        size.textContent = toSize(asset.size) + " · " + getArch();
        card.classList.remove("package-unavailable");
      } else {
        link.href = release ? release.html_url : latestUrl;
        link.textContent = release ? L("ดูไฟล์ทั้งหมด ↗") : L("ตรวจสอบบน GitHub ↗");
        link.removeAttribute("download");
        link.setAttribute("aria-label", L("{type} — เปิดหน้า GitHub Releases", { type: type }));
        card.classList.toggle("package-unavailable", Boolean(release));
        size.textContent = release ? L("ไม่มีไฟล์ {arch} ใน Release นี้", { arch: getArch() }) : L("กำลังรอข้อมูลจาก GitHub");
      }
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    });
  }

  function installCommand(type) {
    if (type === "flathub") {
      return "flatpak install flathub " + flathubAppId + "\nflatpak run " + flathubAppId;
    }
    var asset = findAsset(type, getArch());
    if (release && !asset) {
      return L("# Release {tag} ไม่มีไฟล์ {type} สำหรับ {arch}", { tag: release.tag_name, type: type, arch: getArch() }) +
        "\n" + L("# เลือกแพ็กเกจที่มีปุ่มดาวน์โหลด หรือเปิด GitHub Releases เพื่อตรวจสอบ");
    }
    if (!asset) {
      return L("# ยังดึงข้อมูลชื่อไฟล์จาก GitHub ไม่สำเร็จ") +
        "\n" + L("# เปิด GitHub Releases ดาวน์โหลดไฟล์ก่อน แล้วกลับมาเลือกแพ็กเกจอีกครั้ง");
    }

    var filename = asset.name;
    switch (type) {
      case "AppImage":
        return "cd ~/Downloads\nchmod +x -- " + filename + "\n./" + filename;
      case "deb":
        return "cd ~/Downloads\nsudo apt install ./" + filename;
      case "rpm":
        return "cd ~/Downloads\nsudo dnf install ./" + filename;
      case "flatpak":
        return "cd ~/Downloads\nflatpak install --user ./" + filename + "\nflatpak run dev.cytechteam.Liney";
      default:
        return L("# ไม่มีคำสั่งติดตั้งสำหรับแพ็กเกจนี้");
    }
  }

  function renderInstall() {
    var code = document.getElementById("install-command");
    if (!code) return;
    code.textContent = installCommand(installTab);
    var detail = installation[installTab];
    document.getElementById("install-terminal-label").textContent = detail.title;
    document.getElementById("install-description").textContent = L(detail.description);
    document.querySelectorAll("[data-install-tab]").forEach(function (button) {
      var selected = button.dataset.installTab === installTab;
      button.classList.toggle("selected", selected);
      button.setAttribute("aria-pressed", selected ? "true" : "false");
    });
  }

  function render() {
    renderArchitectureOptions();
    renderCards();
    renderInstall();
  }

  if (archSelect) archSelect.addEventListener("change", render);
  document.querySelectorAll("[data-install-tab]").forEach(function (button) {
    button.addEventListener("click", function () {
      installTab = button.dataset.installTab;
      renderInstall();
    });
  });
  function applyFlathubAvailability() {
    document.querySelectorAll("[data-flathub-card]").forEach(function (card) {
      card.style.display = flathubEnabled ? "" : "none";
    });
    document.querySelectorAll('[data-install-tab="flathub"]').forEach(function (tab) {
      tab.style.display = flathubEnabled ? "" : "none";
      tab.disabled = !flathubEnabled;
    });
    if (!flathubEnabled) return;
    document.querySelectorAll("[data-flathub-link]").forEach(function (link) {
      link.href = flathubUrl;
    });
    document.querySelectorAll("[data-flathub-id]").forEach(function (node) {
      node.textContent = flathubAppId;
    });
  }
  applyFlathubAvailability();

  var copy = document.getElementById("copy-install-command");
  if (copy) copy.addEventListener("click", function () {
    var command = document.getElementById("install-command").textContent;
    if (!navigator.clipboard || !navigator.clipboard.writeText) {
      copy.textContent = L("เลือกข้อความแล้วคัดลอก");
      return;
    }
    navigator.clipboard.writeText(command).then(function () {
      copy.textContent = L("คัดลอกแล้ว ✓");
    }).catch(function () {
      copy.textContent = L("เลือกข้อความแล้วคัดลอก");
    });
  });

  function applyRelease(data) {
    if (!data || !/^v\d+\.\d+\.\d+/.test(data.tag_name || "") ||
        data.draft || data.prerelease ||
        typeof data.html_url !== "string" ||
        data.html_url.indexOf("https://github.com/" + repository + "/releases/tag/") !== 0 ||
        !Array.isArray(data.assets)) throw new Error("Release data invalid");

    release = data;
    setText("[data-release-version]", data.tag_name);
    var date = new Date(data.published_at);
    if (!Number.isNaN(date.getTime())) {
      setText("[data-release-date]", L("เผยแพร่ {date}", { date: new Intl.DateTimeFormat(typeof window.lineyLocale === "function" ? window.lineyLocale() : "th-TH", { dateStyle: "medium" }).format(date) }));
    }
    document.querySelectorAll("[data-release-link]").forEach(function (link) {
      link.href = data.html_url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    });
    state = "ok";
    renderState();
    render();
  }

  function failGracefully() {
    state = "fail";
    renderState();
    render();
  }

  function renderState() {
    if (state === "ok") {
      setText("#release-sync-state", L("ตรวจสอบรายชื่อไฟล์จาก GitHub Release แล้ว"));
    } else if (state === "fail") {
      setText("[data-release-version]", L("ดูรุ่นล่าสุดบน GitHub"));
      setText("#release-sync-state", L("ไม่สามารถตรวจสอบข้อมูล Release อัตโนมัติ"));
      setText("[data-release-date]", L("เปิด GitHub Releases เพื่อดูเวอร์ชันและไฟล์ที่เผยแพร่จริง"));
    }
  }

  document.addEventListener("liney:langchange", function () {
    renderState();
    if (release) {
      var date = new Date(release.published_at);
      if (!Number.isNaN(date.getTime())) {
        setText("[data-release-date]", L("เผยแพร่ {date}", { date: new Intl.DateTimeFormat(typeof window.lineyLocale === "function" ? window.lineyLocale() : "th-TH", { dateStyle: "medium" }).format(date) }));
      }
    }
    render();
  });

  if (typeof fetch === "function") {
    fetch(apiUrl, { headers: { "Accept": "application/vnd.github+json" } })
      .then(function (response) {
        if (!response.ok) throw new Error("GitHub " + response.status);
        return response.json();
      })
      .then(applyRelease)
      .catch(failGracefully);
  } else {
    failGracefully();
  }
})();
