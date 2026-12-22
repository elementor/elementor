export function getClassicAddContext( view, addMethod ) {
	const categoryId = view.$el.closest( '.elementor-panel-category' ).attr( 'id' );

	return {
		panel: 'classic',
		tab: $e.routes.is( 'panel/elements/global' ) ? 'globals' : 'widgets',
		category: categoryId?.replace( 'elementor-panel-category-', '' ) ?? view.model.get( 'categories' )?.[ 0 ],
		add_method: addMethod,
		from_search: !! elementor.channels.panelElements.request( 'filter:value' ),
	};
}

function getSwitchContext( context ) {
	if ( 'classic' !== context?.panel ) {
		return {};
	}

	return { switched_from_atomic: window.elementorV2?.editorElementsPanel?.consumeSwitchedFromAtomic?.() ?? false };
}

export function trackAddElement( model, context ) {
	if ( ! elementorCommon?.eventsManager?.dispatchEvent ) {
		return;
	}

	const elType = model?.elType ?? '';
	const widgetType = model?.widgetType ?? '';
	const elementName = 'widget' === elType ? widgetType : elType;

	elementorCommon.eventsManager.dispatchEvent( 'add_element', {
		location: 'editor_panel',
		element_name: elementName,
		element_type: elType,
		widget_type: widgetType,
		...context,
		...getSwitchContext( context ),
	} );
}
