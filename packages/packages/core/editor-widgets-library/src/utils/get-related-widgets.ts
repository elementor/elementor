import { type LibraryWidget } from '../types';

const MAX_RELATED_WIDGETS = 4;

export function getRelatedWidgets( widgets: LibraryWidget[], current: LibraryWidget ): LibraryWidget[] {
	const others = widgets.filter( ( { id } ) => id !== current.id );
	const sharesCategory = ( { categories }: LibraryWidget ) =>
		categories.some( ( category ) => current.categories.includes( category ) );

	return [ ...others.filter( sharesCategory ), ...others.filter( ( widget ) => ! sharesCategory( widget ) ) ].slice(
		0,
		MAX_RELATED_WIDGETS
	);
}
