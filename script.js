const formats = {
  svg: { label: 'SVG', description: 'A list of instructions, not pixels.', note: 'Edges remain mathematically sharp at every size.' },
  png: { label: 'PNG', description: 'A compact indexed palette: three colors and no compromise.', note: 'Its palette makes this unusually small for a lossless raster.' },
  jpg: { label: 'JPG', description: 'A photograph codec asked to preserve a geometric drawing.', note: 'Quality 1–100 all introduce extra greys, so no JPG survives the three-colour rule.' }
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
