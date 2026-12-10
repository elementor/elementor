import { shouldShowChildren } from '../legacy/navigator';
import { type LegacyCollection, type LegacyModel, type StructureFilter } from '../legacy/types';

const getChildren = ( model: LegacyModel ) => ( model.get( 'elements' ) as LegacyCollection | undefined )?.models ?? [];

// Walks the element tree once: the elements that match, and every ancestor of a match (kept visible as context).
// It skips the children the Structure panel doesn't list (e.g. loop items), since they can't be shown.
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

		if ( isElement && ! shouldShowChildren( model ) ) {
			return;
		}

		ancestors.push( id );
		getChildren( model ).forEach( ( child ) => walk( child, ancestors ) );
		ancestors.pop();
	};

	walk( root, [] );

	return { matchIds, contextIds };
}
