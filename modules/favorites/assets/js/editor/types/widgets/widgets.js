import FavoriteType from '../../favorite-type';
import PanelCategoryBehavior from './behaviors/panel-category-behavior';

const SITE_WIDGET_ID_PREFIX = 'elementor/site/';

export default class Widgets extends FavoriteType {
	constructor() {
		super();

		elementor.hooks.addFilter( 'panel/category/behaviors', this.addCategoryBehavior.bind( this ) );
		elementor.hooks.addFilter( 'panel/element/contextMenuGroups', this.addContextMenuGroups.bind( this ) );
	}

	getName() {
		return 'widgets';
	}

	create( favorite ) {
		const widgetCache = this.getWidgetCache( favorite );

		if ( undefined !== widgetCache ) {
			widgetCache.categories.push( this.getCategorySlug() );

			const result = $e.data.create(
				'favorites/index',
				{},
				{
					type: this.getName(),
					favorite,
				},
			);

			this.refreshCategories();

			return result;
		}

		return false;
	}

	delete( favorite ) {
		const widgetCache = this.getWidgetCache( favorite );

		if ( undefined !== widgetCache ) {
			widgetCache.categories.splice( widgetCache.categories.indexOf( this.getCategorySlug() ), 1 );

			const result = $e.data.delete(
				'favorites/index',
				{
					type: this.getName(),
					favorite,
				},
			);

			this.refreshCategories();

			return result;
		}

		return false;
	}

	toggle( favorite ) {
		const widgetCache = this.getWidgetCache( favorite );

		if ( undefined !== widgetCache ) {
			const args = {
				type: this.getName(),
				favorite,
			};

			if ( this.isFavorite( favorite ) ) {
				return $e.run( 'favorites/delete', args );
			}

			return $e.run( 'favorites/create', args );
		}

		return false;
	}

	/**
	 * Check whether a given widget is already favorite.
	 *
	 * @param {*} widget
	 * @return {boolean} true if this widget is a favorite widget
	 */
	isFavorite( widget ) {
		const widgetCache = this.getWidgetCache( widget );

		if ( undefined !== widgetCache ) {
			return widgetCache.categories
				.includes( this.getCategorySlug() );
		}

		return false;
	}

	/**
	 * Get favorites category name in widgets panel.
	 *
	 * @return {string} favorites category
	 */
	getCategorySlug() {
		return 'favorites';
	}

	addCategoryBehavior( behaviors ) {
		return Object.assign( {}, behaviors, {
			favoriteWidgets: {
				behaviorClass: PanelCategoryBehavior,
			},
		} );
	}

	/**
	 * A filter callback to add the favorites context menu groups to
	 * element view.
	 *
	 * @param {*} groups
	 * @param {*} context
	 * @return {[]} groups
	 */
	addContextMenuGroups( groups, context ) {
		const widget = this.getFavoriteKey( context.options.model );

		if ( this.isUnfavoritableCompositeWidget( context.options.model, widget ) ) {
			return groups;
		}

		return groups.concat( [
			{
				name: 'favorite-toggle',
				actions: [
					{
						name: 'toggle',
						icon: this.isFavorite( widget )
							? 'eicon-heart-o'
							: 'eicon-heart',
						title: this.isFavorite( widget )
							? __( 'Remove from Favorites', 'elementor' )
							: __( 'Add to Favorites', 'elementor' ),
						callback: () => {
							this.toggle( widget );

							if ( this.isFavorite( widget ) ) {
								elementor.notifications.showToast( {
									message: __( 'Added', 'elementor' ),
								} );
							}
						},
					},
				],
			},
		] );
	}

	/**
	 * Re-render the categories view to reflect changes, while restoring
	 * scroll position.
	 */
	refreshCategories() {
		const psElement = elementor.getPanelView().perfectScrollbar.element,
			psScrollTop = psElement.scrollTop,
			psHeight = psElement.scrollHeight;

		$e.route( 'panel/elements/categories', {
			refresh: true,
			onAfter: () => {
				psElement.scrollTop = psScrollTop + ( psElement.scrollHeight - psHeight );
			},
		} );
	}

	/**
	 * Get the widget cache object which stores the widgets config.
	 *
	 * @param {*} widget
	 * @return {{}} widget cache object
	 */
	getWidgetCache( widget ) {
		return elementor.widgetsCache[ widget ] || this.getCompositePanelItem( widget );
	}

	/**
	 * Saved composite widgets share their `elType` with a base element, so the saved widget id
	 * has to win, otherwise the base element is favorited instead.
	 *
	 * @param {*} model
	 * @return {string} favorite key
	 */
	getFavoriteKey( model ) {
		if ( model.get( 'custom' )?.compositeWidgetId ) {
			return model.get( 'custom' )?.compositeWidgetId;
		}

		return model.get( 'widgetType' ) || model.get( 'elType' );
	}

	/**
	 * Only saved site widgets can be favorited; built-in composite widgets are listed in the panel but not favoritable.
	 *
	 * @param {string} widget
	 * @return {Object|undefined} panel item
	 */
	getCompositePanelItem( widget ) {
		if ( ! widget?.startsWith( SITE_WIDGET_ID_PREFIX ) ) {
			return undefined;
		}

		return ( elementor.config.compositeWidgetsPanelItems || [] )
			.find( ( item ) => item.name === widget );
	}

	isUnfavoritableCompositeWidget( model, widget ) {
		return !! model.get( 'custom' )?.compositeWidgetId && undefined === this.getWidgetCache( widget );
	}
}
