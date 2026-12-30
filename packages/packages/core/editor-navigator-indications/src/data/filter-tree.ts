import { getStructureChildren } from '../legacy/navigator';
import { type LegacyModel, type StructureFilter } from '../legacy/types';

// Walks the element tree once: the elements that match, and every ancestor of a match (kept visible as context).
// It follows the children the Structure panel lists, since others (e.g. loop items) can't be shown.
export function collectStructureFilter(
	root: LegacyModel,
	isMatch: ( model: LegacyModel ) => boolean
): Omit< StructureFilter, 'isActive' > {
	const matchIds = new Set< string >();
	const contextIds = new Set< string >();

	const walk = ( model: LegacyModel, ancestors: string[] ) => {
		const id = model.get( 'id' ) as string;
		const isElement = !! model.get( 'elType' );

		if ( isElement && isMatch( model ) ) {
			matchIds.add( id );
			ancestors.forEach( ( ancestorId ) => contextIds.add( ancestorId ) );
		}

		ancestors.push( id );
		getStructureChildren( model ).forEach( ( child ) => walk( child, ancestors ) );
		ancestors.pop();
	};

	walk( root, [] );

	return { matchIds, contextIds };
}
