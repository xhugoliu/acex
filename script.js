const formats = {
  svg: { label: 'SVG', description: 'A list of instructions, not pixels.', note: 'Edges remain mathematically sharp at every size.' },
  png: { label: 'PNG', description: 'A compact indexed palette: three colors and no compromise.', note: 'Its palette makes this unusually small for a lossless raster.' },
  jpg: { label: 'JPG', description: 'A photograph codec asked to preserve a geometric drawing.', note: 'Compression can soften the diagonal edge—use the zoom in your imagination.' },
  webp: { label: 'WEBP', description: 'Modern predictive compression finds plenty of repetition here.', note: 'Excellent byte savings, with a little more encoding machinery.' }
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
