(function () {
  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (char) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
    });
  }

  function looksLikeEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }

  function safeHttpUrl(value) {
    try {
      var url = new URL(value, window.location.origin);
      if (url.protocol === "http:" || url.protocol === "https:") return url.href;
    } catch (error) {
      return "";
    }
    return "";
  }

  function dig(obj, path) {
    return path.split(".").reduce(function (cur, key) {
      return cur && cur[key] != null ? cur[key] : undefined;
    }, obj);
  }

  function setupHero() {
    var root = document.documentElement;
    if (!root.classList.contains("hero-intro")) return;
    var hero = document.querySelector(".hero");
    var sculpture = hero && hero.querySelector(".sculpture");
    if (!hero || !sculpture) {
      root.classList.remove("hero-intro");
      return;
    }
    if (window.scrollY > 24) {
      root.classList.remove("hero-intro");
      return;
    }

    var settled = false;
    var copy = hero.querySelector(".hero-copy");
    var duration = 900;

    function settle() {
      if (settled) return;
      settled = true;
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("wheel", onWheel);
      hero.removeEventListener("pointermove", onPointerMove);

      var first = sculpture.getBoundingClientRect();
      var introHeight = hero.getBoundingClientRect().height;
      hero.classList.add("is-settling");
      root.classList.remove("hero-intro");
      var last = sculpture.getBoundingClientRect();
      var settledHeight = hero.getBoundingClientRect().height;
      var scaleFrom = last.width ? first.width / last.width : 1;
      var dx = first.left - last.left;
      var dy = first.top - last.top;

      hero.style.height = introHeight + "px";
      sculpture.style.transformOrigin = "top left";
      if (copy) copy.style.opacity = "0";

      var start = performance.now();
      function frame(now) {
        var t = Math.min(1, (now - start) / duration);
        var e = 1 - Math.pow(1 - t, 3);
        hero.style.height = (introHeight + (settledHeight - introHeight) * e) + "px";
        sculpture.style.transform = "translate(" + (dx * (1 - e)) + "px," + (dy * (1 - e)) + "px) scale(" + (scaleFrom + (1 - scaleFrom) * e) + ")";
        if (copy) copy.style.opacity = String(Math.max(0, Math.min(1, t / 0.55)));
        if (t < 1) {
          requestAnimationFrame(frame);
          return;
        }
        hero.classList.remove("is-settling");
        hero.style.height = "";
        sculpture.style.transform = "";
        sculpture.style.transformOrigin = "";
        if (copy) copy.style.opacity = "";
      }
      requestAnimationFrame(frame);
    }

    function onScroll() {
      if (window.scrollY > 28) settle();
    }

    function onWheel(event) {
      if (event.deltaY > 8) settle();
    }

    function onPointerMove(event) {
      var rect = hero.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right) return;
      if (event.clientY < rect.top || event.clientY > rect.bottom) return;
      settle();
    }

    hero.addEventListener("pointermove", onPointerMove);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("wheel", onWheel, { passive: true });
  }

  function setupNav() {
    var toggle = document.querySelector("[data-nav-toggle]");
    var nav = document.querySelector("[data-nav]");
    if (!toggle || !nav) return;

    function setOpen(open) {
      nav.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    }

    toggle.addEventListener("click", function () {
      setOpen(toggle.getAttribute("aria-expanded") !== "true");
    });

    nav.addEventListener("click", function (event) {
      if (event.target.closest("a")) setOpen(false);
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") setOpen(false);
    });
  }

  function applyCopy(copy) {
    if (!copy) return;
    document.querySelectorAll("[data-k]").forEach(function (el) {
      var value = dig(copy, el.getAttribute("data-k"));
      if (typeof value === "string" && value.trim()) el.textContent = value;
    });
  }

  function applyEmpresa(empresa) {
    document.querySelectorAll("[data-dato]").forEach(function (el) {
      var value = String(empresa[el.getAttribute("data-dato")] || "").trim();
      if (!value) return;
      el.textContent = value;
      el.classList.remove("pendiente");
    });
    document.querySelectorAll("[data-si]").forEach(function (row) {
      var value = String(empresa[row.getAttribute("data-si")] || "").trim();
      if (value) row.hidden = false;
    });
  }

  function applyEka(productos, lang) {
    var desc = document.querySelector("[data-eka-desc]");
    var link = document.querySelector("[data-eka-url]");
    var list = Array.isArray(productos) ? productos : [];
    var eka = null;
    list.forEach(function (item) {
      if (item && String(item.nombre || "").toUpperCase().replace(/!+$/, "") === "EKA") eka = item;
    });
    if (!eka && list.length) eka = list[0];
    if (!eka) return;
    var text = "";
    if (eka.descripcion && typeof eka.descripcion === "object") text = eka.descripcion[lang] || "";
    else text = eka.descripcion || "";
    if (desc && String(text).trim()) desc.textContent = text;
    var href = safeHttpUrl(String(eka.url || "").trim());
    if (link && href) {
      link.hidden = false;
      link.href = href;
    }
  }

  function msg(form, name, fallback) {
    return form.getAttribute(name) || fallback;
  }

  function fieldError(input, message) {
    var error = document.getElementById(input.getAttribute("aria-describedby"));
    if (message) {
      input.setAttribute("aria-invalid", "true");
      if (error) {
        error.hidden = false;
        error.textContent = message;
      }
      return message;
    }
    input.removeAttribute("aria-invalid");
    if (error) {
      error.hidden = true;
      error.textContent = "";
    }
    return "";
  }

  function setupContacto(estado) {
    var form = document.querySelector("[data-form-contacto]");
    if (!form) return;
    var resumen = document.getElementById("form-resumen");
    var resultado = document.getElementById("resultado");
    var nombre = document.getElementById("nombre");
    var correo = document.getElementById("correo");
    var mensaje = document.getElementById("mensaje");
    var intents = document.querySelectorAll("[data-intent]");
    var intentError = document.getElementById("error-intencion");
    if (!resumen || !resultado || !nombre || !correo || !mensaje) return;

    intents.forEach(function (btn) {
      btn.addEventListener("click", function () {
        intents.forEach(function (other) {
          other.setAttribute("aria-pressed", other === btn ? "true" : "false");
        });
        if (intentError) {
          intentError.hidden = true;
          intentError.textContent = "";
        }
      });
    });

    function chosenIntent() {
      var chosen = null;
      intents.forEach(function (btn) {
        if (btn.getAttribute("aria-pressed") === "true") chosen = btn;
      });
      return chosen;
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var nombreValor = nombre.value.trim();
      var correoValor = correo.value.trim();
      var mensajeValor = mensaje.value.trim();
      var errNombre = msg(form, "data-err-nombre", "Escriba su nombre.");
      var errCorreo = msg(form, "data-err-correo", "Escriba su correo electrónico.");
      var errBad = msg(form, "data-err-correo-bad", "Ese correo no tiene un formato reconocible.");
      var errMensaje = msg(form, "data-err-mensaje", "Escriba su mensaje.");
      var errIntent = msg(form, "data-err-intent", "Elegí por qué nos escribís.");
      var correoMsg = !correoValor ? errCorreo : looksLikeEmail(correoValor) ? "" : errBad;
      var intentBtn = chosenIntent();
      var errores = [];
      if (!intentBtn) {
        errores.push(errIntent);
        if (intentError) {
          intentError.hidden = false;
          intentError.textContent = errIntent;
        }
      } else if (intentError) {
        intentError.hidden = true;
        intentError.textContent = "";
      }
      if (fieldError(nombre, nombreValor ? "" : errNombre)) errores.push(errNombre);
      if (fieldError(correo, correoMsg)) errores.push(correoMsg);
      if (fieldError(mensaje, mensajeValor ? "" : errMensaje)) errores.push(errMensaje);

      if (errores.length) {
        resumen.hidden = false;
        resumen.innerHTML =
          "<p>" + esc(msg(form, "data-err-resumen", "Revise los campos indicados. No se envió nada.")) + "</p><ul>" +
          errores.map(function (item) { return "<li>" + esc(item) + "</li>"; }).join("") +
          "</ul>";
        resultado.hidden = true;
        form.hidden = false;
        resumen.focus();
        return;
      }

      resumen.hidden = true;
      var destino = estado.destino || "info@quantyva.net";
      var back = esc(msg(form, "data-ok-back", "Volver al formulario"));
      var intentLabel = intentBtn.textContent.trim();
      var intentHtml = '<p class="resultado-intent">' + esc(intentLabel) + "</p>";
      var submitBtn = form.querySelector("[type=submit]");
      if (submitBtn) submitBtn.disabled = true;

      var datos = new FormData();
      datos.append("nombre", nombreValor);
      datos.append("correo", correoValor);
      datos.append("mensaje", mensajeValor);
      datos.append("intent", intentLabel);

      fetch("/enviar.php", { method: "POST", body: datos, headers: { Accept: "application/json" } })
        .then(function (response) {
          return response.json().then(function (data) {
            return { ok: response.ok && data && data.ok, reason: (data && data.reason) || "" };
          }).catch(function () { return { ok: false, reason: "" }; });
        })
        .catch(function () { return { ok: false, reason: "" }; })
        .then(function (result) {
          if (submitBtn) submitBtn.disabled = false;
          resultado.hidden = false;
          if (result.ok) {
            var sentBody = msg(form, "data-sent-body", "").replace("{email}", destino);
            resultado.innerHTML =
              '<h2 tabindex="-1">' + esc(msg(form, "data-sent-title", "")) + "</h2>" +
              intentHtml +
              "<p>" + esc(sentBody) + "</p>" +
              '<button type="button" class="btn btn-ghost" data-volver>' + back + "</button>";
            form.hidden = true;
            form.reset();
            intents.forEach(function (btn) { btn.setAttribute("aria-pressed", "false"); });
          } else {
            var failBody = msg(form, "data-fail-body", "");
            if (result.reason === "config") failBody = msg(form, "data-fail-config", failBody);
            if (result.reason === "auth") failBody = msg(form, "data-fail-auth", failBody);
            if (result.reason === "smtp") failBody = msg(form, "data-fail-smtp", failBody);
            resultado.innerHTML =
              '<h2 tabindex="-1">' + esc(msg(form, "data-fail-title", "")) + "</h2>" +
              intentHtml +
              "<p>" + esc(failBody) + ' <a href="mailto:' + esc(destino) + '">' + esc(destino) + "</a>.</p>" +
              '<button type="button" class="btn btn-ghost" data-volver>' + back + "</button>";
          }
          var titulo = resultado.querySelector("h2");
          if (titulo) titulo.focus();
        });
    });

    resultado.addEventListener("click", function (event) {
      if (!event.target.closest("[data-volver]")) return;
      resultado.hidden = true;
      resultado.innerHTML = "";
      form.hidden = false;
      nombre.focus();
    });
  }

  function publicarCorreo(estado, copy) {
    if (!estado.destino) return;
    var nota = document.querySelector("[data-nota-contacto]");
    var publicado = document.querySelector("[data-correo-publicado]");
    var notaTxt = copy && copy.contact && copy.contact.noteWithMail;
    if (nota && notaTxt) nota.textContent = notaTxt.replace("{email}", estado.destino);
    if (publicado) {
      publicado.hidden = false;
      var label = (copy && copy.contact && copy.contact.published) || "Correo publicado";
      publicado.innerHTML = esc(label) + ': <a href="mailto:' + esc(estado.destino) + '">' + esc(estado.destino) + "</a>";
    }
  }

  var lang = document.body.getAttribute("data-lang") || "es";
  var contentUrl = document.body.getAttribute("data-content") || "content/site.json";
  var estadoContacto = { destino: "" };

  setupNav();
  setupHero();
  setupContacto(estadoContacto);

  fetch(contentUrl, { cache: "no-store" })
    .then(function (response) {
      if (!response.ok) throw new Error("content");
      return response.json();
    })
    .catch(function () { return null; })
    .then(function (data) {
      if (!data) return;
      var empresa = data.empresa || {};
      var correo = String(empresa.correo || "").trim();
      estadoContacto.destino = looksLikeEmail(correo) ? correo : "";
      var copy = data.i18n && data.i18n[lang];
      applyCopy(copy);
      var contactForm = document.querySelector("[data-form-contacto]");
      if (contactForm && copy && copy.contact && copy.contact.intentError) {
        contactForm.setAttribute("data-err-intent", copy.contact.intentError);
      }
      applyEmpresa(empresa);
      applyEka(data.productos, lang);
      publicarCorreo(estadoContacto, copy);
    });
})();
