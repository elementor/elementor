import ElementView from './element';
import { isStructureIndicationsEnabled } from './structure-indications/feature';
import { mountStructureIndicationsFilterUi } from './structure-indications/filter-ui';
import { scheduleStructureIndicationsSync } from './structure-indications/sync';

export default class extends Marionette.LayoutView {
	getTemplate() {
		return '#tmpl-elementor-navigator';
	}

	id() {
		return 'elementor-navigator__inner';
	}

	ui() {
		return {
			toggleButton: '#elementor-navigator__toggle-all',
			toggleButtonIcon: '#elementor-navigator__toggle-all i',
			toggleButtonA11yText: '#elementor-navigator__toggle-all span',
			closeButton: '#elementor-navigator__close',
		};
	}

	behaviors() {
		const behaviors = {};
		return elementor.hooks.applyFilters( 'navigator/layout/behaviors', behaviors, this );
	}

	events() {
		return {
			'click @ui.toggleButton': 'toggleElements',
			'click @ui.closeButton': 'onCloseButtonClick',
			'keyup @ui.closeButton': 'onCloseButtonKeyPress',
		};
	}

	regions() {
		return {
			elements: '#elementor-navigator__elements',
		};
	}

	toggleElements() {
		const state = 'expand' === this.ui.toggleButton.data( 'elementor-action' ),
			a11yText = state ? __( 'Collapse all elements', 'elementor' ) : __( 'Expand all elements', 'elementor' ),
			classes = [ 'eicon-collapse', 'eicon-expand' ];

		this.ui.toggleButton
			.data( 'elementor-action', state ? 'collapse' : 'expand' );

		this.ui.toggleButtonIcon
			.removeClass( classes[ +state ] )
			.addClass( classes[ +! state ] );

		this.ui.toggleButtonA11yText.text( a11yText );

		this.elements.currentView.recursiveChildInvoke( 'toggleList', state );
	}

	activateElementsMouseInteraction() {
		this.elements.currentView.recursiveChildInvoke( 'activateMouseInteraction' );
	}

	deactivateElementsMouseInteraction() {
		this.elements.currentView.recursiveChildInvoke( 'deactivateMouseInteraction' );
	}

	/**
	 * Recursively update elements selection in the navigator.
	 */
	updateSelection() {
		this.elements.currentView.recursiveChildInvoke( 'updateSelection' );
	}

	onShow() {
		this.elements.show( new ElementView( {
			model: elementor.elementsModel,
		} ) );

		if ( isStructureIndicationsEnabled() ) {
			mountStructureIndicationsFilterUi( this );
			scheduleStructureIndicationsSync();
		}
	}

	onCloseButtonClick() {
		$e.components.get( 'navigator' ).close();
	}

	onCloseButtonKeyPress( event ) {
		const ENTER_KEY = 13;

		if ( ENTER_KEY === event.keyCode ) {
			this.onCloseButtonClick();
		}
	}
}
