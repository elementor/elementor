/**
 * @typedef {import('../../container/container')} Container
 */
export default class Manager extends elementorModules.editor.utils.Module {
	/**
	 * Selected elements.
	 *
	 * The list of the selected elements.
	 *
	 * @type {{}}
	 */
	elements = {};

	/**
	 * Selected elements type.
	 *
	 * Represents the common type of multiple selected elements, or false when the selected elements are of different
	 * types.
	 *
	 * @type {string|boolean}
	 */
	type = false;

	/**
	 * Manager constructor.
	 *
	 * @return {Manager} manager
	 */
	constructor() {
		super();

		// Using a Proxy in order to use update methods only once on external invocations, but internally the `add` or
		// `remove` methods may be executed many times, when update methods will be used only once.
		return new Proxy( this, {
			get( target, prop ) {
				if ( [ 'add', 'remove' ].includes( prop ) ) {
					return ( ...args ) => {
						if ( ! target.isAllowed() ) {
							return;
						}

						const result = target[ prop ]( ...args );

						target.updateType();
						target.updateSortable();

						if ( target.shouldUpdatePanelPage( prop, args ) ) {
							target.updatePanelPage();
						}

						target.updateNavigator();

						return result;
					};
				}

				return Reflect.get( ...arguments );
			},
		} );
	}

	/**
	 * Get selection elements.
	 *
	 * Get the list of selected elements as an array of containers. If a fallback element container specified, it will
	 * be returned when there are no selected elements.
	 *
	 * @param {Container[]|Container} fallback
	 * @return {Container[]} selection elements
	 */
	getElements( fallback = null ) {
		let result = Object.values( this.elements );

		if ( ! result.length && fallback ) {
			result = Array.isArray( fallback ) ? fallback : [ fallback ];
		}

		return result;
	}

	/**
	 * Add elements to selection.
	 *
	 * Add new elements to selection by their container, and clear the currently selected elements unless appending is
	 * active, in which case the new elements are just added to the current selection.
	 *
	 * @param {Container[]|Container} containers
	 * @param {boolean}               append
	 */
	add( containers, append = false ) {
		if ( ! this.isAllowed() ) {
			return;
		}

		containers = Array.isArray( containers ) ? containers : [ containers ];

		// If command/ctrl+click not clicked, clear selected elements.
		if ( ! append ) {
			this.remove( [], true );
		}

		for ( const container of containers ) {
			this.elements[ container.id ] = container;

			container.view.select();
		}
	}

	/**
	 * Remove elements from selection.
	 *
	 * Remove elements from selection by their container, unless the parameter for clearing all selected elements is
	 * active, in which case the the whole selection is cleared.
	 *
	 * A third argument `{ shouldUpdatePanel: false }` leaves the panel on its current page instead of re-opening the
	 * default one, see `shouldUpdatePanelPage`.
	 *
	 * @param {Container[]|Container} containers
	 * @param {boolean}               all
	 */
	remove( containers, all = false ) {
		if ( ! this.isAllowed() ) {
			return;
		}

		containers = Array.isArray( containers ) ? containers : [ containers ];

		if ( all ) {
			containers = this.getElements();
		}

		for ( const container of containers ) {
			delete this.elements[ container.id ];

			container.view.deselect();
		}
	}

	/**
	 * Does element selected.
	 *
	 * Check whether an element container exists in the selected elements.
	 *
	 * @param {Container} container
	 * @return {boolean} true if the container exists in the selected elements
	 */
	has( container ) {
		return this.getElements()
			.includes( container );
	}

	/**
	 * Update selected elements type.
	 *
	 * Resolve the common type of all selected elements and assign it as class property. When the selected objects are
	 * of different types, `false` is assigned.
	 */
	updateType() {
		const elements = this.getElements();

		this.type = Boolean( elements.length ) && elements.reduce( ( previous, current ) => {
			if ( previous === current.type ) {
				return current.type;
			}

			return false;
		}, elements[ 0 ].type );
	}

	/**
	 * Update sortable state.
	 *
	 * In case more than one element is selected, currently sorting supposed to be disabled, and vice-versa.
	 */
	updateSortable() {
		elementor.toggleSortableState( ! this.isMultiple() );
	}

	/**
	 * Whether a selection change should update the panel page.
	 *
	 * Removing elements accepts `{ shouldUpdatePanel: false }`, so callers that clear the selection while another panel
	 * (e.g. Site content) is open can keep that panel instead of returning to the default page.
	 *
	 * @param {string} method The selection method that ran: `add` or `remove`.
	 * @param {Array}  args   The arguments it ran with.
	 * @return {boolean} false when the caller asked to keep the current panel page
	 */
	shouldUpdatePanelPage( method, args ) {
		if ( 'remove' !== method ) {
			return true;
		}

		return false !== args[ 2 ]?.shouldUpdatePanel;
	}

	/**
	 * Update the panel page.
	 *
	 * Selected elements affect the panel panel in a way that when element is selected - its settings page is displayed,
	 * and when the element is blurred (unfocused) - the the default page opened. When more than one element selected,
	 * the default page should appear.
	 */
	updatePanelPage() {
		const elements = this.getElements();

		if ( 1 === elements.length ) {
			$e.run( 'panel/editor/open', {
				model: elements[ 0 ].model,
				view: elements[ 0 ].view,
			} );
		} else {
			$e.internal( 'panel/open-default', {
				autoFocusSearch: false,
			} );
		}
	}

	/**
	 * Update navigator selections.
	 *
	 * Any change in the document selected elements should be reflected in the navigator, this method is responsible for
	 * updating the navigator.
	 */
	updateNavigator() {
		if ( ! $e.components.get( 'document/elements' ).utils.showNavigator() ) {
			return;
		}

		elementor.navigator.getLayout()
			.elements.currentView.recursiveChildInvoke( 'updateSelection' );
	}

	/**
	 * Is multiple selection.
	 *
	 * Check whether multiple elements were selected.
	 *
	 * @return {boolean} true if multiple elements were selected
	 */
	isMultiple() {
		return this.getElements().length > 1;
	}

	/**
	 * Is selection of same type.
	 *
	 * Check whether the selected elements are of same type.
	 *
	 * @return {boolean} true if the selected elements are of same type
	 */
	isSameType() {
		return ! this.getElements().length ||
			Boolean( this.type );
	}

	isAllowed() {
		return 'edit' === elementor.channels.dataEditMode.request( 'activeMode' );
	}
}
