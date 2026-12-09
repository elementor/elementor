import ElementView from './element';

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

		elementor.hooks.doAction( 'navigator/layout/show', this );
	}

	onDestroy() {
		elementor.hooks.doAction( 'navigator/layout/destroy', this );
	}

	getRootModel() {
		return this.elements.currentView?.model ?? null;
	}

	/**
	 * A slot in the header, before the close button, for extensions to render into.
	 *
	 * @return {HTMLElement} The slot element.
	 */
	getHeaderActionsElement() {
		const header = this.el.querySelector( '#elementor-navigator__header' );
		let slot = header.querySelector( '#elementor-navigator__header__actions' );

		if ( ! slot ) {
			slot = document.createElement( 'span' );
			slot.id = 'elementor-navigator__header__actions';
			header.insertBefore( slot, this.ui.closeButton[ 0 ] );
			header.classList.add( 'elementor-navigator__header--has-actions' );
		}

		return slot;
	}

	/**
	 * A slot at the end of the elements list, for an extension's empty state.
	 *
	 * @return {HTMLElement} The slot element.
	 */
	getElementsFooterElement() {
		const list = this.elements.$el[ 0 ];
		let slot = list.querySelector( ':scope > .elementor-navigator__elements-footer' );

		if ( ! slot ) {
			slot = document.createElement( 'div' );
			slot.className = 'elementor-navigator__elements-footer';
			list.appendChild( slot );
		}

		return slot;
	}

	/**
	 * Render the element indicators again.
	 *
	 * @param {string[]|null} elementIds Only these elements; all elements when omitted.
	 */
	refreshIndicators( elementIds = null ) {
		this.elements.currentView?.recursiveChildInvoke( 'refreshIndicators', elementIds );
	}

	isStructureFilterActive() {
		return !! this.structureFilter?.isActive;
	}

	/**
	 * Show only matching elements and their ancestors. See `applyStructureFilter` in the element view.
	 *
	 * @param {Object}      filter
	 * @param {boolean}     filter.isActive   Whether a filter is applied.
	 * @param {Set<string>} filter.matchIds   Elements that match the filter.
	 * @param {Set<string>} filter.contextIds Ancestors of matching elements.
	 */
	applyStructureFilter( filter ) {
		this.structureFilter = filter;

		this.$el.closest( '#elementor-navigator' ).toggleClass( 'elementor-navigator--structure-filter-active', filter.isActive );
		this.ui.toggleButton.prop( 'disabled', filter.isActive );

		this.elements.currentView?.recursiveChildInvoke( 'applyStructureFilter', filter );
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
