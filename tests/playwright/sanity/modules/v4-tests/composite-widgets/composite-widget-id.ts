export const COMPOSITE_WIDGET_VENDOR = 'elementor';
export const COMPOSITE_WIDGET_CORE_GROUP = 'core';

export function buildCompositeWidgetId(
	name: string,
	group: string = COMPOSITE_WIDGET_CORE_GROUP,
	vendor: string = COMPOSITE_WIDGET_VENDOR,
) {
	return `${ vendor }/${ group }/${ name }`;
}

export function buildCompositeWidgetClassPrefix( id: string ) {
	return `e-w-${ id.replace( /\//g, '_' ) }`;
}
