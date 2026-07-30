const formats = {
  svg: { label: 'SVG', description: 'A list of instructions, not pixels.', note: 'Edges remain mathematically sharp at every size.' },
  png: { label: 'PNG', description: 'A compact indexed palette: three colors and no compromise.', note: 'Its palette makes this unusually small for a lossless raster.' },
  jpg: { label: 'JPG', description: 'A lossless, predictive branch of the JPEG standard.', note: 'SOF3 preserves every pixel, but it is 34.6× larger than PNG and needs a decoder that supports lossless JPEG.' },
  webp: { label: 'WEBP', description: 'A lossless VP8L stream built for compact web images.', note: '766 B and exact pixels: it leads PNG and AVIF, while JXL now sets the overall record.' },
  avif: { label: 'AVIF', description: 'A lossless AV1 image with explicit colour signalling.', note: '2,553 B and pixel-perfect, but its AV1 machinery is heavier than WebP and JXL for this simple image.' },
  jxl: { label: 'JXL', description: 'A mathematically lossless JPEG XL codestream in 8-bit grayscale.', note: '203 B, exact pixels: the smallest standard raster here—and even 26 B below the SVG source.' },
  acex: { label: 'ACEX', description: 'A 12-byte parameter set for this exact five-square construction.', note: 'The custom record: no pixels stored, fully reconstructed by the project decoder. It is exact, but not a standard image format.' }
};

document.querySelectorAll('.format-card').forEach(card => {
  card.addEventListener('click', () => {
    const current = formats[card.dataset.format];
    document.querySelectorAll('.format-card').forEach(item => {
      item.classList.remove('selected');
      item.setAttribute('aria-selected', 'false');
    });
    card.classList.add('selected');
    card.setAttribute('aria-selected', 'true');
    document.querySelector('#formatLabel').textContent = current.label;
    document.querySelector('#formatDescription').textContent = current.description;
    document.querySelector('#formatNote').textContent = current.note;
  });
});
