/**
 * Snippet 1 — Budget Planner
 * Responsable: Integrante 1
 * Objetivo: Administrar el presupuesto disponible para un evento.
 *
 * Módulo independiente con lógica pura exportable + controlador de interfaz
 * y persistencia propia en localStorage.
 */
(function (root) {
  'use strict';

  const STORAGE_KEY = 'evently_budget_planner_v1';

  const DEFAULT_CATEGORIES = [
    'Lugar y renta',
    'Alimentos y bebidas',
    'Decoración y flores',
    'Música y entretenimiento',
    'Fotografía y video',
    'Invitaciones y papelería',
    'Otros gastos',
  ];

  /**
   * Calcula el resumen del presupuesto a partir del monto total y los gastos registrados.
   * Acepta un arreglo de números o de objetos { monto }.
   *
   * @param {number} total - Presupuesto total disponible.
   * @param {Array<number|{monto: number}>} gastos - Lista de gastos registrados.
   * @returns {{ gastado: number, disponible: number, porcentaje: number }}
   */
  function calcularPresupuesto(total, gastos) {
    const safeTotal = Number.isFinite(Number(total)) && Number(total) >= 0 ? Number(total) : 0;
    const lista = Array.isArray(gastos) ? gastos : [];

    const gastado = lista.reduce((suma, gasto) => {
      const monto = typeof gasto === 'number' ? gasto : Number(gasto && gasto.monto);
      return suma + (Number.isFinite(monto) && monto >= 0 ? monto : 0);
    }, 0);

    return {
      gastado,
      disponible: safeTotal - gastado,
      porcentaje: safeTotal > 0 ? (gastado / safeTotal) * 100 : 0,
    };
  }

  /**
   * Determina el estado financiero del presupuesto para retroalimentación visual.
   * @param {number} total
   * @param {{ gastado: number, disponible: number, porcentaje: number }} resumen
   * @returns {{ code: string, label: string, description: string }}
   */
  function obtenerEstadoPresupuesto(total, resumen) {
    if (total === 0 && resumen.gastado === 0) {
      return {
        code: 'neutral',
        label: 'Sin presupuesto definido',
        description: 'Ingresa un presupuesto total y registra tus primeros gastos.',
      };
    }
    if (resumen.disponible < 0) {
      return {
        code: 'excedido',
        label: 'Presupuesto excedido',
        description: 'Los gastos registrados superan el presupuesto definido.',
      };
    }
    if (total > 0 && resumen.disponible === 0) {
      return {
        code: 'agotado',
        label: 'Presupuesto agotado',
        description: 'Has utilizado el 100% de tu presupuesto disponible.',
      };
    }
    if (resumen.porcentaje >= 85) {
      return {
        code: 'alerta',
        label: 'Cerca del límite',
        description: 'Has consumido más del 85% del presupuesto asignado.',
      };
    }
    return {
      code: 'suficiente',
      label: 'Presupuesto suficiente',
      description: 'Tus gastos se mantienen bajo control dentro del presupuesto.',
    };
  }

  /**
   * Agrupa gastos por categoría para mostrar un desglose claro.
   * @param {Array<{categoria: string, monto: number}>} gastos
   * @returns {Array<{categoria: string, monto: number}>}
   */
  function agruparPorCategoria(gastos) {
    const mapa = new Map();
    gastos.forEach((item) => {
      const cat = item.categoria || 'Otros gastos';
      mapa.set(cat, (mapa.get(cat) || 0) + item.monto);
    });
    return Array.from(mapa.entries())
      .map(([categoria, monto]) => ({ categoria, monto }))
      .sort((a, b) => b.monto - a.monto);
  }

  /**
   * Inicializa la interfaz independiente del Budget Planner.
   * @param {object} [options]
   * @param {function} [options.onChange] - Callback opcional al actualizar datos.
   */
  function init(options = {}) {
    if (typeof document === 'undefined') return null;

    const Utils = root.Evently && root.Evently.Utils;
    if (!Utils) return null;

    const totalInput = document.getElementById('bp-total-budget');
    const totalError = document.getElementById('bp-total-error');
    const form = document.getElementById('bp-expense-form');
    const categorySelect = document.getElementById('bp-category');
    const descriptionInput = document.getElementById('bp-description');
    const amountInput = document.getElementById('bp-amount');
    const formError = document.getElementById('bp-form-error');
    const clearBtn = document.getElementById('bp-clear-expenses');

    const statTotal = document.getElementById('bp-stat-total');
    const statSpent = document.getElementById('bp-stat-spent');
    const statAvailable = document.getElementById('bp-stat-available');
    const statAvailableLabel = document.getElementById('bp-stat-available-label');
    const statPercentage = document.getElementById('bp-stat-percentage');
    const progressFill = document.getElementById('bp-progress-fill');
    const progressBar = document.getElementById('bp-progress-bar');
    const statusBadge = document.getElementById('bp-status-badge');
    const statusDescription = document.getElementById('bp-status-description');
    const expensesList = document.getElementById('bp-expenses-list');
    const expensesCount = document.getElementById('bp-expenses-count');
    const categoryBreakdown = document.getElementById('bp-category-breakdown');

    if (!totalInput || !form) return null;

    let state = Utils.loadFromStorage(STORAGE_KEY, {
      total: 10000,
      gastos: [],
    });

    // Sanitización inicial del estado almacenado
    if (!Number.isFinite(Number(state.total)) || Number(state.total) < 0) {
      state.total = 0;
    }
    if (!Array.isArray(state.gastos)) {
      state.gastos = [];
    }

    // Poblar categorías si el select está vacío
    if (categorySelect && categorySelect.options.length === 0) {
      DEFAULT_CATEGORIES.forEach((cat) => {
        const option = document.createElement('option');
        option.value = cat;
        option.textContent = cat;
        categorySelect.appendChild(option);
      });
    }

    function persist() {
      Utils.saveToStorage(STORAGE_KEY, state);
    }

    function notify(resumen) {
      if (typeof options.onChange === 'function') {
        options.onChange({
          total: state.total,
          gastos: state.gastos,
          ...resumen,
        });
      }
    }

    function render() {
      const resumen = calcularPresupuesto(state.total, state.gastos);
      const estado = obtenerEstadoPresupuesto(state.total, resumen);

      statTotal.textContent = Utils.formatCurrency(state.total);
      statSpent.textContent = Utils.formatCurrency(resumen.gastado);

      if (resumen.disponible < 0) {
        statAvailableLabel.textContent = 'Excedente sobre presupuesto';
        statAvailable.textContent = `-${Utils.formatCurrency(Math.abs(resumen.disponible))}`;
        statAvailable.classList.add('is-danger');
      } else {
        statAvailableLabel.textContent = 'Disponible';
        statAvailable.textContent = Utils.formatCurrency(resumen.disponible);
        statAvailable.classList.remove('is-danger');
      }

      const displayPct =
        state.total === 0 && resumen.gastado > 0
          ? 'Sin límite'
          : Utils.formatPercentage(resumen.porcentaje);
      statPercentage.textContent = displayPct;

      const clampedBarWidth =
        state.total === 0 && resumen.gastado > 0
          ? 100
          : Math.min(Math.max(resumen.porcentaje, 0), 100);
      progressFill.style.width = `${clampedBarWidth}%`;
      progressFill.dataset.status = estado.code;
      if (progressBar) {
        progressBar.setAttribute('aria-valuenow', String(Math.round(clampedBarWidth)));
      }

      statusBadge.textContent = estado.label;
      statusBadge.dataset.status = estado.code;
      statusDescription.textContent = estado.description;

      // Renderizar contador y lista de gastos
      expensesCount.textContent =
        state.gastos.length === 1
          ? '1 gasto registrado'
          : `${state.gastos.length} gastos registrados`;

      if (clearBtn) {
        clearBtn.hidden = state.gastos.length === 0;
      }

      if (state.gastos.length === 0) {
        expensesList.innerHTML = `
          <div class="empty-state">
            <p class="empty-state__title">Aún no hay gastos registrados</p>
            <p class="empty-state__text">Agrega el primer gasto con su categoría y monto para calcular tu disponibilidad en tiempo real.</p>
          </div>
        `;
      } else {
        expensesList.innerHTML = state.gastos
          .map((gasto) => {
            const pctOfBudget =
              state.total > 0 ? Utils.formatPercentage((gasto.monto / state.total) * 100) : null;
            return `
              <li class="item-row" data-id="${Utils.escapeHtml(gasto.id)}">
                <div class="item-row__main">
                  <span class="item-row__tag">${Utils.escapeHtml(gasto.categoria)}</span>
                  <span class="item-row__title">${Utils.escapeHtml(gasto.descripcion || gasto.categoria)}</span>
                </div>
                <div class="item-row__meta">
                  <div class="item-row__amount-group">
                    <strong class="item-row__amount">${Utils.formatCurrency(gasto.monto)}</strong>
                    ${pctOfBudget ? `<span class="item-row__sub">${pctOfBudget}</span>` : ''}
                  </div>
                  <button
                    type="button"
                    class="icon-btn"
                    data-action="delete-expense"
                    data-id="${Utils.escapeHtml(gasto.id)}"
                    aria-label="Eliminar gasto ${Utils.escapeHtml(gasto.descripcion || gasto.categoria)}"
                    title="Eliminar gasto"
                  >
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                      <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                  </button>
                </div>
              </li>
            `;
          })
          .join('');
      }

      // Renderizar desglose por categoría
      if (categoryBreakdown) {
        const agrupado = agruparPorCategoria(state.gastos);
        if (agrupado.length === 0) {
          categoryBreakdown.innerHTML = '';
          categoryBreakdown.hidden = true;
        } else {
          categoryBreakdown.hidden = false;
          categoryBreakdown.innerHTML = `
            <p class="sub-label">Distribución por categoría</p>
            <div class="category-chips">
              ${agrupado
                .map((cat) => {
                  const share =
                    resumen.gastado > 0
                      ? Utils.formatPercentage((cat.monto / resumen.gastado) * 100)
                      : '0%';
                  return `
                    <div class="category-chip">
                      <span class="category-chip__name">${Utils.escapeHtml(cat.categoria)}</span>
                      <span class="category-chip__val">${Utils.formatCurrency(cat.monto)} <em>(${share})</em></span>
                    </div>
                  `;
                })
                .join('')}
            </div>
          `;
        }
      }

      notify(resumen);
    }

    // Sincronizar input inicial
    totalInput.value = state.total > 0 ? String(state.total) : '';

    totalInput.addEventListener('input', () => {
      const check = Utils.validateNumberInput(totalInput.value, {
        label: 'El presupuesto total',
        allowZero: true,
        required: false,
      });

      if (!check.valid) {
        totalError.textContent = check.error;
        totalInput.classList.add('is-invalid');
        return;
      }

      totalError.textContent = '';
      totalInput.classList.remove('is-invalid');
      state.total = check.value;
      persist();
      render();
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();

      const categoria = (categorySelect.value || '').trim();
      const descripcion = (descriptionInput.value || '').trim();
      const amountCheck = Utils.validateNumberInput(amountInput.value, {
        label: 'La cantidad gastada',
        allowZero: false,
        required: true,
      });

      if (!categoria) {
        formError.textContent = 'Selecciona una categoría para el gasto.';
        categorySelect.classList.add('is-invalid');
        return;
      }
      categorySelect.classList.remove('is-invalid');

      if (!amountCheck.valid) {
        formError.textContent = amountCheck.error;
        amountInput.classList.add('is-invalid');
        amountInput.focus();
        return;
      }

      formError.textContent = '';
      amountInput.classList.remove('is-invalid');

      state.gastos.unshift({
        id: Utils.createId('gasto'),
        categoria,
        descripcion: descripcion || categoria,
        monto: amountCheck.value,
      });

      descriptionInput.value = '';
      amountInput.value = '';
      persist();
      render();
      amountInput.focus();
    });

    expensesList.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-action="delete-expense"]');
      if (!btn) return;
      const id = btn.dataset.id;
      state.gastos = state.gastos.filter((g) => g.id !== id);
      persist();
      render();
    });

    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        state.gastos = [];
        persist();
        render();
      });
    }

    render();

    return {
      setTotal(newTotal) {
        const num = Number(newTotal);
        if (!Number.isFinite(num) || num < 0) return;
        state.total = Math.round(num * 100) / 100;
        totalInput.value = String(state.total);
        totalError.textContent = '';
        totalInput.classList.remove('is-invalid');
        persist();
        render();
      },
      loadDemo() {
        // Caso exacto del PRD: presupuesto $10,000 y gastos $6,000 -> $4,000 disponibles (60%)
        state = {
          total: 10000,
          gastos: [
            { id: Utils.createId('gasto'), categoria: 'Lugar y renta', descripcion: 'Anticipo del jardín', monto: 2500 },
            { id: Utils.createId('gasto'), categoria: 'Alimentos y bebidas', descripcion: 'Servicio de catering inicial', monto: 2000 },
            { id: Utils.createId('gasto'), categoria: 'Decoración y flores', descripcion: 'Centros de mesa y velas', monto: 1500 },
          ],
        };
        totalInput.value = String(state.total);
        totalError.textContent = '';
        formError.textContent = '';
        totalInput.classList.remove('is-invalid');
        amountInput.classList.remove('is-invalid');
        persist();
        render();
      },
      reset() {
        state = { total: 0, gastos: [] };
        totalInput.value = '';
        descriptionInput.value = '';
        amountInput.value = '';
        totalError.textContent = '';
        formError.textContent = '';
        totalInput.classList.remove('is-invalid');
        amountInput.classList.remove('is-invalid');
        persist();
        render();
      },
      getSummary() {
        return {
          total: state.total,
          gastos: state.gastos,
          ...calcularPresupuesto(state.total, state.gastos),
        };
      },
    };
  }

  const BudgetPlanner = {
    calcularPresupuesto,
    obtenerEstadoPresupuesto,
    agruparPorCategoria,
    init,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = BudgetPlanner;
  } else {
    root.Evently = root.Evently || {};
    root.Evently.BudgetPlanner = BudgetPlanner;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
