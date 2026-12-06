// Shrinks a picked image in the browser before upload, so files stay small.
// aspect: crop to this width/height ratio from the centre (null keeps the shape).
export function shrinkImage(file, { maxWidth = 1600, aspect = null, quality = 0.86 } = {}) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      let sw = img.width, sh = img.height;
      if (aspect) { if (sw / sh > aspect) sw = Math.round(sh * aspect); else sh = Math.round(sw / aspect); }
      const scale = Math.min(1, maxWidth / sw);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(sw * scale);
      canvas.height = Math.round(sh * scale);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Could not read that image'))), 'image/jpeg', quality);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read that image')); };
    img.src = url;
  });
}
