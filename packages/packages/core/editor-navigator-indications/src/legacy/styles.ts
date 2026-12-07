const STYLE_ID = 'elementor-structure-indications-styles';

// Self-contained, so the legacy navigator stylesheet doesn't change. Everything is scoped to this package's classes.
const CSS = `
#elementor-navigator #elementor-navigator__header__actions {
	display: inline-flex;
	align-items: center;
}

#elementor-navigator.elementor-navigator--structure-filter-active #elementor-navigator__toggle-all {
	opacity: 0.4;
	cursor: default;
}

#elementor-navigator .elementor-navigator__item--structure-filter-context .elementor-navigator__element__title {
	color: var(--e-a-color-txt-muted);
}

#elementor-navigator .elementor-navigator__element--structure-filter-hidden {
	display: none !important;
}

#elementor-navigator .elementor-navigator__element--structure-filter-ancestor > .elementor-navigator__item + .elementor-navigator__elements {
	display: block !important;
	height: auto !important;
}

#elementor-navigator .elementor-navigator__structure-filter-empty-host {
	box-sizing: border-box;
	width: 100%;
}

#elementor-navigator .elementor-navigator__structure-filter-empty {
	padding: 24px 16px 16px;
	text-align: center;
	color: var(--e-a-color-txt-secondary);
}

#elementor-navigator .elementor-navigator__structure-filter-empty__title {
	margin: 0 0 4px;
	color: var(--e-a-color-txt);
}

#elementor-navigator .elementor-navigator__structure-filter-empty__message {
	display: block;
	margin: 0 0 12px;
	line-height: 1.45;
}

#elementor-navigator .elementor-navigator__structure-filter-clear {
	display: block;
	margin: 0 auto;
}

/* The row's visibility toggle is positioned over the end of the row, so the badges stop short of it. */
#elementor-navigator .elementor-navigator__element__structure-indications {
	display: inline-flex;
	flex: 0 0 auto;
	align-items: center;
	gap: 6px;
	margin-inline-end: 36px;
}

#elementor-navigator .elementor-navigator__element__structure-indication {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	gap: 1px;
	height: 24px;
	margin: 0;
	padding: 0;
	border: 0;
	border-radius: 0;
	background: transparent;
	box-shadow: none;
	appearance: none;
	color: var(--e-a-color-txt);
	cursor: pointer;
	font-size: 11px;
	font-weight: 600;
	font-variant-numeric: tabular-nums;
}

#elementor-navigator .elementor-navigator__element__structure-indication:hover {
	color: var(--e-a-color-txt-hover);
}

#elementor-navigator .elementor-navigator__element__structure-indication:focus-visible {
	outline: 1px solid var(--e-a-border-color-focus);
	outline-offset: 1px;
}

#elementor-navigator .elementor-navigator__element__structure-indication:disabled {
	cursor: default;
	opacity: 0.45;
}

#elementor-navigator .elementor-navigator__element__structure-indication i {
	font-size: 13px;
}
`;

export function injectStyles() {
	if ( document.getElementById( STYLE_ID ) ) {
		return;
	}

	const style = document.createElement( 'style' );

	style.id = STYLE_ID;
	style.textContent = CSS;
	document.head.append( style );
}
