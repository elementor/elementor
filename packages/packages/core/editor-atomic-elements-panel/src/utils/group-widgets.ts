import { type RegisteredElementTile } from '@elementor/editor-elements-panel';
import { __ } from '@wordpress/i18n';

import { type WidgetsCache } from './get-atomic-widgets';
import { type CustomCategory } from './get-custom-categories';
import { getCoreVersion, isWidgetNew } from './is-widget-new';

export type ElementTile = {
	elType: string;
	widgetType: string;
	title: string;
	icon?: string;
	keywords?: string[];
	settings?: Record< string, unknown >;
	categories?: string[];
	custom?: Record< string, unknown >;
	editable?: boolean;
	showInPanel?: boolean;
	hideOnSearch?: boolean;
	atomic?: boolean;
	isNew?: boolean;
	promotionType?: string;
	favoritable?: boolean;
};

export type PromotionTile = {
	tile: ElementTile;
	categories: string[];
};

export type ElementGroup = {
	id: string;
	title: string;
	tiles: ElementTile[];
	isOpenByDefault?: boolean;
};

const FALLBACK_GROUP_ID = 'v4-elements';
const FORM_GROUP_ID = 'form';
const FORM_CATEGORY = 'atomic-form';

type GroupDefinition = {
	id: string;
	title: string;
	widgetTypes: string[];
	isOpenByDefault?: boolean;
	isShownWhenEmpty?: boolean;
};

const GROUPS: GroupDefinition[] = [
	{ id: 'layout', title: __( 'Layout', 'elementor' ), widgetTypes: [ 'e-div-block', 'e-flexbox', 'e-grid' ] },
	{
		id: 'basic',
		title: __( 'Content', 'elementor' ),
		widgetTypes: [ 'e-heading', 'e-paragraph', 'e-image', 'e-svg', 'e-button', 'e-divider' ],
	},
	{
		id: 'media',
		title: __( 'Media', 'elementor' ),
		widgetTypes: [ 'e-youtube', 'e-self-hosted-video', 'e-background-video', 'e-google-maps' ],
	},
	{
		id: 'interactive',
		title: __( 'Interactive', 'elementor' ),
		widgetTypes: [ 'e-tabs', 'e-accordion', 'e-list', 'e-menu', 'e-collection-loop', 'e-carousel' ],
	},
	{ id: FORM_GROUP_ID, title: __( 'Form', 'elementor' ), widgetTypes: [ 'e-form' ] },
	{ id: FALLBACK_GROUP_ID, title: __( 'Atomic Elements', 'elementor' ), widgetTypes: [] },
];

/**
 * Registered tiles are not widget types, so they name their own group and are placed as registered.
 * Favorites are stored on the widgets cache, so registrants should pass `favoritable: false`.
 * @param widgets
 * @param lockedTiles
 * @param registeredTiles
 * @param customCategories
 */
export function groupWidgets(
	widgets: WidgetsCache,
	lockedTiles: PromotionTile[] = [],
	registeredTiles: RegisteredElementTile[] = [],
	customCategories: CustomCategory[] = []
): ElementGroup[] {
	const groups: GroupDefinition[] = [
		...GROUPS,
		...customCategories
			.filter( ( { id } ) => ! GROUPS.some( ( group ) => group.id === id ) )
			.map( ( category ) => ( { ...category, widgetTypes: [] } ) ),
	];
	const tilesByGroup = new Map< string, ElementTile[] >();
	const coreVersion = getCoreVersion();

	const placedTiles = [
		...Object.entries( widgets ).map( ( [ widgetType, widget ] ) => ( {
			groupId: resolveGroupId( widgetType, widget.categories, customCategories ),
			tile: {
				elType: widget.elType ?? 'widget',
				widgetType,
				title: widget.title,
				icon: widget.icon,
				keywords: widget.keywords,
				settings: widget.custom?.isPreset ? widget.custom.preset_settings : undefined,
				categories: widget.categories,
				custom: widget.custom,
				editable: widget.editable,
				showInPanel: widget.show_in_panel,
				hideOnSearch: widget.hide_on_search,
				atomic: !! widget.atomic,
				isNew: isWidgetNew( widget.new_until_version, coreVersion ),
			},
		} ) ),
		...lockedTiles.map( ( { tile, categories } ) => ( {
			groupId: resolveGroupId( tile.widgetType, categories, customCategories ),
			tile,
		} ) ),
		...registeredTiles.map( ( { groupId, newUntilVersion, ...tile } ) => ( {
			groupId: resolveRegisteredGroupId( groupId, groups ),
			tile: { ...tile, isNew: isWidgetNew( newUntilVersion, coreVersion ) },
		} ) ),
	];

	const seenWidgetTypes = new Set< string >();

	placedTiles.forEach( ( { groupId, tile } ) => {
		if ( seenWidgetTypes.has( tile.widgetType ) ) {
			return;
		}

		seenWidgetTypes.add( tile.widgetType );
		tilesByGroup.set( groupId, [ ...( tilesByGroup.get( groupId ) ?? [] ), tile ] );
	} );

	return groups
		.filter( ( { id, isShownWhenEmpty } ) => tilesByGroup.has( id ) || isShownWhenEmpty )
		.map( ( { id, title, widgetTypes, isOpenByDefault } ) => ( {
			id,
			title,
			tiles: sortByInventory( tilesByGroup.get( id ) ?? [], widgetTypes ),
			isOpenByDefault,
		} ) );
}

function sortByInventory( tiles: ElementTile[], widgetTypes: string[] ) {
	const position = ( { widgetType }: ElementTile ) => {
		const index = widgetTypes.indexOf( widgetType );

		return index === -1 ? Infinity : index;
	};

	// Array.prototype.sort is stable, so unlisted tiles keep their original order after the listed ones.
	return [ ...tiles ].sort( ( a, b ) => {
		const positionA = position( a );
		const positionB = position( b );

		if ( positionA === positionB ) {
			return 0;
		}

		return positionA < positionB ? -1 : 1;
	} );
}

function resolveGroupId( widgetType: string, categories: string[] = [], customCategories: CustomCategory[] = [] ) {
	const mappedGroup = GROUPS.find( ( group ) => group.widgetTypes.includes( widgetType ) );

	if ( mappedGroup ) {
		return mappedGroup.id;
	}

	const customCategory = customCategories.find( ( { id } ) => categories.includes( id ) );

	if ( customCategory ) {
		return customCategory.id;
	}

	return categories.includes( FORM_CATEGORY ) ? FORM_GROUP_ID : FALLBACK_GROUP_ID;
}

function resolveRegisteredGroupId( groupId: string, groups: { id: string }[] ) {
	return groups.some( ( group ) => group.id === groupId ) ? groupId : FALLBACK_GROUP_ID;
}
