import { type ExtendedWindow } from '../types';
import { EXCLUDED_CATEGORIES, isListed, type WidgetsCache } from './get-atomic-widgets';

export type CustomCategory = {
	id: string;
	title: string;
	isOpenByDefault: boolean;
	isShownWhenEmpty: boolean;
};

export function getCustomCategories(): CustomCategory[] {
	const config = ( window as unknown as ExtendedWindow ).elementor?.config?.document?.panel?.elements_categories;

	return Object.entries( config ?? {} )
		.filter( ( [ id, category ] ) => category.isAddedCategory && ! EXCLUDED_CATEGORIES.includes( id ) )
		.map( ( [ id, category ] ) => ( {
			id,
			title: category.title,
			isOpenByDefault: category.active !== false,
			isShownWhenEmpty: category.hideIfEmpty === false,
		} ) );
}

export function getCustomCategoryWidgets( cache: WidgetsCache | null ): WidgetsCache {
	const resolvedCache = cache ?? {};
	const categoryIds = new Set( getCustomCategories().map( ( { id } ) => id ) );

	return Object.fromEntries(
		Object.entries( resolvedCache ).filter(
			( [ , widget ] ) =>
				isListed( widget, resolvedCache ) && widget.categories?.some( ( id ) => categoryIds.has( id ) )
		)
	);
}
