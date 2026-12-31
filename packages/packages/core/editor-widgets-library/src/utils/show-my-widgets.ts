const FINDER_OPEN_PANEL_EVENT = 'elementor/finder/open-panel';

export function showMyWidgets() {
	window.dispatchEvent( new CustomEvent( FINDER_OPEN_PANEL_EVENT, { detail: { panel: 'my-widgets' } } ) );
}
