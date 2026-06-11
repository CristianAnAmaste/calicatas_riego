document.addEventListener('DOMContentLoaded', function () {
  const deleteForm = document.querySelector('form[action^="/calicatas/control/eliminar/"]');

  if (!deleteForm) return;

  deleteForm.addEventListener('submit', function (event) {
    if (!window.confirm('¿Estás seguro de eliminar esta calicata?')) {
      event.preventDefault();
    }
  });
});
