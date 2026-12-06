const trigger = document.getElementById('filter-trigger');
const dialog = document.getElementById('run-filters');
const form = dialog.querySelector('.filter-form');

function showSelection(picker) {
  const selected = picker.querySelector('input:checked');
  if (selected) picker.querySelector('[data-filter-value]').textContent = selected.nextElementSibling.textContent;
}

trigger.addEventListener('click', (event) => {
  dialog.classList.toggle('animate', event.detail > 0);
  dialog.showModal();
});

dialog.addEventListener('click', (event) => {
  if (event.target === dialog) dialog.close();
});

dialog.addEventListener('close', () => {
  form.reset();
  for (const picker of form.querySelectorAll('.filter-picker')) {
    picker.open = false;
    showSelection(picker);
  }
});

form.addEventListener('change', (event) => {
  const picker = event.target.closest('.filter-picker');
  if (picker) showSelection(picker);
});
