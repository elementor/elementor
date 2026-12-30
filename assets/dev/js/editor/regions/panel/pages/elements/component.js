import ComponentBase from 'elementor-api/modules/component-base';

export default class Component extends ComponentBase {
	getNamespace() {
		return 'panel/elements';
	}

	defaultTabs() {
		return {
			categories: { title: __( 'Elements', 'elementor' ) },
			global: { title: __( 'Global', 'elementor' ) },
		};
	}

	getTabsWrapperSelector() {
		return '#elementor-panel-elements-navigation';
	}

	renderTab( tab, args = {} ) {
		this.manager.setPage( 'elements', null, args ).showView( tab );
	}

	activateTab( tab, args ) {
		super.activateTab( tab, args );

		this.markTabClicks( args );

		elementorCommon.eventsManager.dispatchEvent(
			elementorCommon.eventsManager.config.names.v1[ tab ],
			{
				location: elementorCommon.eventsManager.config.locations.widgetPanel,
				secondaryLocation: elementorCommon.eventsManager.config.secondaryLocations[ tab ],
				trigger: elementorCommon.eventsManager.config.triggers.click,
				element: elementorCommon.eventsManager.config.elements.accordionSection,
				panel: 'classic',
				is_automatic: ! args?.isUserClick,
			},
		);
	}

	markTabClicks( args ) {
		jQuery( this.getTabsWrapperSelector() + ' .elementor-component-tab' )
			.off( 'click' )
			.on( 'click', ( event ) => {
				$e.route( this.getTabRoute( event.currentTarget.dataset.tab ), { ...args, isUserClick: true } );
			} );
	}
}
