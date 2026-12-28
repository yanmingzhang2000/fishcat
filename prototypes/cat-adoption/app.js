(() => {
  const maxPhotos = 3;
  const state = { photos: [], name: "", hatched: false };

  const photoInput = document.querySelector("#photoInput");
  const thumbs = document.querySelector("#thumbs");
  const photoHint = document.querySelector("#photoHint");
  const nameInput = document.querySelector("#nameInput");
  const suggestions = document.querySelector("#suggestions");
  const hatchBtn = document.querySelector("#hatchBtn");
  const egg = document.querySelector("#egg");
  const eggText = document.querySelector("#eggText");
  const catCard = document.querySelector("#catCard");
  const catImage = document.querySelector("#catImage");
  const catName = document.querySelector("#catName");
  const catDesc = document.querySelector("#catDesc");
  const palette = document.querySelector("#palette");
  const exportBtn = document.querySelector("#exportBtn");

  const names = ["汤圆", "豆包", "小橘", "奶糖", "麻薯", "布丁"];

  function refresh() {
    state.name = nameInput.value.trim();
    photoHint.textContent = state.photos.length
      ? `已选择 ${state.photos.length} / ${maxPhotos} 张`
      : "还没有选择照片";
    hatchBtn.disabled = state.photos.length === 0 || !state.name;
  }

  function renderThumbs() {
    thumbs.innerHTML = "";
    state.photos.forEach((photo, index) => {
      const item = document.createElement("div");
      item.className = "thumb";
      const img = document.createElement("img");
      img.src = photo.dataUrl;
      img.alt = photo.name;
      const remove = document.createElement("button");
      remove.textContent = "×";
      remove.setAttribute("aria-label", `删除第 ${index + 1} 张图片`);
      remove.addEventListener("click", () => {
        state.photos.splice(index, 1);
        renderThumbs();
        refresh();
      });
      item.append(img, remove);
      thumbs.append(item);
    });
  }

  function averageColor(img) {
    const canvas = document.createElement("canvas");
    const size = 24;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;
    let r = 0, g = 0, b = 0, count = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 16) continue;
      r += data[i];
      g += data[i + 1];
      b += data[i + 2];
      count++;
    }
    if (!count) return "#ffd7b0";
    const hex = (n) => Math.round(n / count).toString(16).padStart(2, "0");
    return `#${hex(r)}${hex(g)}${hex(b)}`;
  }

  function readFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => resolve({
          name: file.name,
          dataUrl: reader.result,
          color: averageColor(img)
        });
        img.onerror = reject;
        img.src = reader.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  async function addPhotos(files) {
    const list = Array.from(files).slice(0, maxPhotos - state.photos.length);
    for (const file of list) {
      try {
        state.photos.push(await readFile(file));
      } catch (err) {
        console.error(err);
      }
    }
    renderThumbs();
    refresh();
  }

  function showCat() {
    const first = state.photos[0];
    catImage.src = first.dataUrl;
    catName.textContent = state.name;
    const colors = [...new Set(state.photos.map((p) => p.color))].slice(0, 3);
    palette.innerHTML = colors.map((c) => `<span style="background:${c}"></span>`).join("");
    catDesc.textContent = "这只小猫已经从蛋里孵出来了。当前版本只保存头像和名字，后续会接入互动猫与打字猫。";
    catCard.classList.remove("hidden");
  }

  function exportSkin() {
    const data = {
      version: 1,
      name: state.name,
      createdAt: new Date().toISOString(),
      photos: state.photos,
      usage: "FishCat adoption prototype skin"
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${state.name || "fishcat"}-skin.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  photoInput.addEventListener("change", (event) => addPhotos(event.target.files));
  nameInput.addEventListener("input", refresh);
  hatchBtn.addEventListener("click", () => {
    if (hatchBtn.disabled) return;
    hatchBtn.disabled = true;
    egg.classList.add("shaking");
    eggText.textContent = "蛋里有什么动静……";
    setTimeout(() => {
      egg.classList.remove("shaking");
      eggText.textContent = "孵化完成！";
      state.hatched = true;
      showCat();
      refresh();
    }, 1800);
  });
  exportBtn.addEventListener("click", () => {
    if (state.hatched) exportSkin();
  });

  names.forEach((name) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = name;
    btn.addEventListener("click", () => {
      nameInput.value = name;
      refresh();
    });
    suggestions.append(btn);
  });

  refresh();
})();
