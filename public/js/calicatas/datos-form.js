document.addEventListener("DOMContentLoaded", function () {

  const form = document.getElementById("calicataForm");
  const profundidades = ['020', '2040', '4060', '6080'];
  const lados = ['OLR', 'PLT', 'LLR'];

  // Solo numeros
  document.querySelectorAll("input[type='text']").forEach(input => {
    input.addEventListener("input", function () {
      this.value = this.value.replace(/[^0-9.]/g, '');
    });

    input.addEventListener("blur", function () {
      if (this.value.trim() === "") this.value = "0";
    });
  });

  // Obtener CE
  function getCE(profundidad, lado) {
    const input = document.querySelector(
      `input[name="datos[${profundidad}][${lado}][conductividad_electrica]"]`
    );
    return input ? parseFloat(input.value || 0) : 0;
  }

  // Validacion vertical de CE
  form.addEventListener("submit", function (event) {

    let advertencias = [];

    lados.forEach(lado => {
      for (let i = 0; i < profundidades.length - 1; i++) {

        const profArriba = profundidades[i];
        const profAbajo  = profundidades[i + 1];

        const ceArriba = getCE(profArriba, lado);
        const ceAbajo  = getCE(profAbajo, lado);

        if (ceArriba > ceAbajo && ceAbajo > 0) {
          advertencias.push(
            `• ${lado} ${profArriba} > ${profAbajo} → ${ceArriba} > ${ceAbajo}`
          );
        }
      }
    });

    if (advertencias.length > 0) {
      const mensaje =
        "⚠️ ADVERTENCIA DE CONDUCTIVIDAD ELÉCTRICA\n\n" +
        "La conductividad no mantiene un gradiente descendente con la profundidad:\n\n" +
        advertencias.join("\n") +
        "\n\n¿Desea continuar de todas formas?";

      if (!confirm(mensaje)) {
        event.preventDefault();
      }
    }
  });

  // Enter como Tab
  form.addEventListener("keydown", function (event) {
    if (event.key === "Enter") {
      event.preventDefault();
      const fields = Array.from(form.querySelectorAll("input, button, select, textarea"));
      const currentIndex = fields.indexOf(document.activeElement);
      if (currentIndex >= 0 && currentIndex < fields.length - 1) {
        fields[currentIndex + 1].focus();
      }
    }
  });

});
