document.addEventListener('DOMContentLoaded', () => {
  const fundoSelect = document.getElementById('fundo');
  const campoSelect = document.getElementById('campo');
  const variedadSelect = document.getElementById('variedad');
  const selects = [
    { element: fundoSelect, key: 'fundo', responseKey: 'fundos', valueKey: 'id_fundo', textKey: 'nombre_fundo', placeholder: 'Todos' },
    { element: campoSelect, key: 'campo', responseKey: 'campos', valueKey: 'id_campo', textKey: 'nombre_campo', placeholder: 'Todos' },
    { element: variedadSelect, key: 'variedad', responseKey: 'variedades', valueKey: 'id_variedad', textKey: 'nombre_variedad', placeholder: 'Todas' },
  ];

  const fillSelect = (select, items, valueKey, textKey, placeholder, selectedValue) => {
    select.innerHTML = `<option value="">${placeholder}</option>`;

    items.forEach((item) => {
      const option = document.createElement('option');
      option.value = item[valueKey];
      option.textContent = item[textKey];
      if (String(selectedValue) === String(item[valueKey])) {
        option.selected = true;
      }
      select.appendChild(option);
    });

    select.value = items.some((item) => String(item[valueKey]) === String(selectedValue))
      ? String(selectedValue)
      : '';
  };

  const syncOptions = async () => {
    const previousValues = {
      fundo: fundoSelect.value,
      campo: campoSelect.value,
      variedad: variedadSelect.value,
    };

    const params = new URLSearchParams(previousValues);
    const response = await fetch(`/calicatas/panel-alertas/opciones?${params.toString()}`);
    const options = await response.json();

    selects.forEach(({ element, key, responseKey, valueKey, textKey, placeholder }) => {
      fillSelect(element, options[responseKey] || [], valueKey, textKey, placeholder, previousValues[key]);
    });
  };

  selects.forEach(({ element }) => {
    element.addEventListener('change', syncOptions);
  });
});
