import { isWidgetNew as checkIsWidgetNew } from './utils/is-widget-new';
import { filterCollections } from './utils/filter-collections';

var PanelElementsCategoriesCollection = require( './collections/categories' ),
	PanelElementsElementsCollection = require( './collections/elements' ),
	PanelElementsCategoriesView = require( './views/categories' ),
	PanelElementsElementsView = elementor.modules.layouts.panel.pages.elements.views.Elements,
	PanelElementsGlobalView = require( './views/global' ),
	PanelElementsSearchView = require( './views/search' ),
	PanelElementsWidgetCreationView = require( './views/widget-creation' ),
	PanelElementsLayoutView;

function elementorIsAngiePluginActive() {
	return Boolean( elementor.config?.widgetCreation?.isAngiePluginActive );
}

PanelElementsLayoutView = Marionette.LayoutView.extend( {
	template: '#tmpl-elementor-panel-elements',

	id: 'elementor-panel-page-elements',

	options: {
		autoFocusSearch: true,
	},

	regions: {
		elements: '#elementor-panel-elements-wrapper',
		widgetCreation: '#elementor-panel-elements-widget-creation-area',
		search: '#elementor-panel-elements-search-area',
		notice: '#elementor-panel-elements-notice-area',
	},

	regionViews: {},

	elementsCollection: null,

	categoriesCollection: null,

	initialize() {
		this.listenTo( elementor.channels.panelElements, 'element:selected', this.destroy );

		this.initElementsCollection();

		this.initCategoriesCollection();

		// Applies the `panel/elements/collections` filter before the region views read the collections.
		const filtered = filterCollections( {
			elementsCollection: this.elementsCollection,
			categoriesCollection: this.categoriesCollection,
		} );

		this.elementsCollection = filtered.elementsCollection;
		this.categoriesCollection = filtered.categoriesCollection;

		this.initRegionViews();
	},

	initRegionViews() {
		var regionViews = {
			elements: {
				region: this.elements,
				view: PanelElementsElementsView,
				options: { collection: this.elementsCollection },
			},
			categories: {
				region: this.elements,
				view: PanelElementsCategoriesView,
				options: { collection: this.categoriesCollection },
			},
			search: {
				region: this.search,
				view: PanelElementsSearchView,
			},
			global: {
				region: this.elements,
				view: PanelElementsGlobalView,
			},
		};

		this.regionViews = elementor.hooks.applyFilters( 'panel/elements/regionViews', regionViews, {
			notice: this.notice,
			elements: this.elements,
			search: this.search,
		} );
	},

	initElementsCollection() {
		const elementsCollection = new PanelElementsElementsCollection();

		// Deprecated widget handling.
		Object.entries( elementor.widgetsCache ).forEach( ( [ widgetName, widgetData ] ) => {
			if ( widgetData.deprecation && elementor.widgetsCache[ widgetData.deprecation.replacement ] ) {
				// Hide the old version from panel and search.
				elementor.widgetsCache[ widgetName ].show_in_panel = false;
				elementor.widgetsCache[ widgetName ].hide_on_search = true;
			}
		} );

		// TODO: Change the array from server syntax, and no need each loop for initialize
		_.each( elementor.widgetsCache, ( widget ) => {
			if ( elementor.config.document.panel.widgets_settings[ widget.widget_type ] ) {
				widget = _.extend( widget, elementor.config.document.panel.widgets_settings[ widget.widget_type ] );
			}

			if ( ! this.shouldAddWidget( widget ) ) {
				return;
			}

			elementsCollection.add( this.getCollectionItem( widget ) );
		} );

		jQuery.each( elementor.config.promotionWidgets, ( index, widget ) => {
			elementsCollection.add( {
				name: widget.name,
				title: widget.title,
				icon: widget.icon,
				categories: JSON.parse( widget.categories ),
				editable: false,
			} );
		} );

		( elementor.config.atomicWidgetPromotions || [] ).forEach( ( { type, widgets } ) => {
			( widgets || [] ).forEach( ( widget ) => {
				elementsCollection.add( {
					name: widget.name,
					title: widget.title,
					icon: widget.icon,
					categories: JSON.parse( widget.categories ),
					editable: false,
					promotionType: type,
					widgetType: widget.name,
				} );
			} );
		} );

		( elementor.config.compositeWidgetsPanelItems || [] ).forEach( ( widget ) => {
			elementsCollection.add( {
				name: widget.name,
				title: widget.title,
				icon: widget.icon,
				categories: widget.categories,
				elType: widget.elType,
				custom: widget.custom,
				disabled: widget.disabled,
				keywords: [],
				isNew: this.isWidgetNew( widget ),
			} );
		} );

		if ( elementor.config.integrationWidgets ) {
			const injectionPoint = elementsCollection.findIndex( { widgetType: 'image-carousel' } ) + 1;

			jQuery.each( elementor.config.integrationWidgets, ( index, widget ) => {
				elementsCollection.add( {
					name: widget.name,
					title: widget.title,
					icon: widget.icon,
					categories: JSON.parse( widget.categories ),
					editable: false,
					integration: true,
					keywords: widget.keywords || [],
				}, {
					at: injectionPoint,
				} );
			} );
		}

		if ( elementorCommon.config.experimentalFeatures.container ) {
			jQuery.each( elementor.config.elementsPresets, ( index, widget ) => {
				const originalWidget = elementor.widgetsCache[ widget.replacements.custom.originalWidget ];

				if ( ! originalWidget ) {
					return;
				}

				const replacements = widget.replacements,
					presetWidget = this.deepMerge( originalWidget, replacements );

				if ( ! this.shouldAddWidget( presetWidget ) ) {
					return;
				}

				elementsCollection.add( this.getCollectionItem( presetWidget ) );
			} );
		}

		this.elementsCollection = elementsCollection;
	},

	isWidgetNew( item ) {
		return checkIsWidgetNew( item, elementor.config.version );
	},

	getCollectionItem( item ) {
		return {
			title: item.title,
			elType: item.elType,
			categories: item.categories,
			keywords: item.keywords,
			icon: item.icon,
			widgetType: item.widget_type,
			custom: item.custom,
			editable: item.editable,
			showInPanel: item.show_in_panel,
			hideOnSearch: item.hide_on_search,
			isNew: this.isWidgetNew( item ),
			atomic: !! item.atomic,
		};
	},

	initCategoriesCollection() {
		var categories = {};

		this.elementsCollection.each( function( element ) {
			// Widgets with showInPanel=false are search-only; exclude from category lists.
			if ( false === element.get( 'showInPanel' ) ) {
				return;
			}

			_.each( element.get( 'categories' ), function( category ) {
				if ( ! categories[ category ] ) {
					categories[ category ] = [];
				}

				categories[ category ].push( element );
			} );
		} );

		var categoriesCollection = new PanelElementsCategoriesCollection();

		_.each( elementor.config.document.panel.elements_categories, function( categoryConfig, categoryName ) {
			// Set defaults.
			if ( 'undefined' === typeof categoryConfig.active ) {
				categoryConfig.active = true;
			}

			if ( 'undefined' === typeof categoryConfig.icon ) {
				categoryConfig.icon = 'font';
			}

			categoriesCollection.add( {
				name: categoryName,
				title: categoryConfig.title,
				icon: categoryConfig.icon,
				defaultActive: categoryConfig.active,
				sort: categoryConfig.sort,
				hideIfEmpty: undefined !== categoryConfig.hideIfEmpty
					? categoryConfig.hideIfEmpty
					: true,
				items: categories[ categoryName ],
				promotion: categoryConfig.promotion ?? null,
			} );
		} );

		this.categoriesCollection = categoriesCollection;
	},

	shouldAddWidget( widget ) {
		const isContainerActive = elementorCommon.config.experimentalFeatures.container;

		if ( 'inner-section' === widget.name && isContainerActive ) {
			return false;
		}

		if ( ! widget.show_in_panel ) {
			// WordPress widgets hidden from the panel section are still added to the
			// collection so they surface when the user types in the search box.
			// All other panel-hidden widgets (deprecated, sub-elements, etc.) stay out.
			return Array.isArray( widget.categories ) && widget.categories.includes( 'wordpress' );
		}

		return true;
	},

	deepMerge( originalObj, replacementObj ) {
		const mergedObj = { ...originalObj };

		for ( const key in replacementObj ) {
			this.deepMergeKey( mergedObj, originalObj, replacementObj, key );
		}

		return mergedObj;
	},

	deepMergeKey( mergedObj, originalObj, replacementObj, key ) {
		if ( ! replacementObj.hasOwnProperty( key ) ) {
			return;
		}

		const isMergeableObject = (
			'object' === typeof replacementObj[ key ] &&
			null !== replacementObj[ key ] &&
			originalObj.hasOwnProperty( key ) &&
			'object' === typeof originalObj[ key ] &&
			null !== originalObj[ key ]
		);

		if ( isMergeableObject ) {
			mergedObj[ key ] = this.deepMerge( originalObj[ key ], replacementObj[ key ] );
		} else {
			mergedObj[ key ] = replacementObj[ key ];
		}
	},

	showView( viewName ) {
		if ( ! $e.components.get( 'document/elements' ).utils.allowAddingWidgets() ) {
			return;
		}

		var viewDetails = this.regionViews[ viewName ],
			options = viewDetails.options || {};

		viewDetails.region.show( new viewDetails.view( options ) );

		if ( 'elements' === viewName ) {
			this.appendStickyPromotion();
		}
	},

	appendStickyPromotion() {
		if ( this.$( '#elementor-panel-get-pro-elements-sticky' ).length ) {
			return;
		}

		const html = Marionette.Renderer.render( '#tmpl-elementor-panel-element-sticky-promotion', {} ).trim();

		if ( html ) {
			this.$el.append( html );
		}
	},

	clearSearchInput() {
		this.getChildView( 'search' ).clearInput();
	},

	changeFilter( filterValue ) {
		elementor.channels.panelElements
			.reply( 'filter:value', filterValue )
			.trigger( 'filter:change' );
	},

	clearFilters() {
		this.changeFilter( null );
		this.clearSearchInput();
	},

	focusSearch() {
		if ( ! elementor.userCan( 'design' ) || ! this.search /* Default panel is not elements */ || ! this.search.currentView /* On global elements empty */ ) {
			return;
		}

		// Don't steal focus from the atomic/legacy panel switcher right after it was used to get here.
		// `data-elements-panel-switcher` is set by the React `ElementsPanelSwitcher` (editor-atomic-elements-panel),
		// which has a test for it. Keep both in sync when renaming.
		if ( this.el.ownerDocument.activeElement?.closest?.( '[data-elements-panel-switcher]' ) ) {
			return;
		}

		this.search.currentView.ui.input.trigger( 'focus' );
	},

	onChildviewChildrenRender() {
		this.updateWidgetCreation();
		elementor.getPanelView().updateScrollbar();
	},

	onChildviewSearchChangeInput( child ) {
		this.changeFilter( child.ui.input.val(), 'search' );
	},

	updateWidgetCreation() {
		const filterValue = elementor.channels.panelElements.request( 'filter:value' );

		if ( ! filterValue ) {
			this.widgetCreation.empty();
			return;
		}

		if ( ! elementorIsAngiePluginActive() || ! elementor.config.user.is_administrator ) {
			this.widgetCreation.empty();
			return;
		}

		const elementsView = this.elements.currentView;

		if ( ! elementsView || ! ( elementsView instanceof PanelElementsElementsView ) ) {
			this.widgetCreation.empty();
			return;
		}

		const emptyResults = 0 === elementsView.children.length;
		const widgetCreationView = new PanelElementsWidgetCreationView( {
			emptyResults,
			searchTerm: filterValue,
		} );

		if ( ! widgetCreationView.hasTemplate() ) {
			this.widgetCreation.empty();
			return;
		}

		this.widgetCreation.show( widgetCreationView );
	},

	onDestroy() {
		elementor.channels.panelElements.reply( 'filter:value', null );
	},

	onShow() {
		this.showView( 'search' );

		if ( this.options.autoFocusSearch ) {
			setTimeout( this.focusSearch.bind( this ) );
		}
	},
} );

module.exports = PanelElementsLayoutView;
