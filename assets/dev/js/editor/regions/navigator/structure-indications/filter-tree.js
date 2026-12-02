import { layerMatchesStructureFilter } from './layer-data';

export const collectMatchingElements = ( rootModel, filters ) => {
	const matches = new Set();

	const walk = ( model ) => {
		if ( layerMatchesStructureFilter( model, filters ) ) {
			matches.add( model.get( 'id' ) );
		}

		const children = model.get( 'elements' )?.models ?? [];

		children.forEach( walk );
	};

	if ( rootModel ) {
		walk( rootModel );
	}

	return matches;
};

export const collectFilterAncestors = ( rootModel, matches ) => {
	const ancestors = new Set();

	const walk = ( model, parentChain ) => {
		const id = model.get( 'id' );

		if ( matches.has( id ) ) {
			parentChain.forEach( ( ancestorId ) => ancestors.add( ancestorId ) );
		}

		parentChain.push( id );

		const children = model.get( 'elements' )?.models ?? [];

		children.forEach( ( child ) => walk( child, parentChain ) );

		parentChain.pop();
	};

	if ( rootModel ) {
		walk( rootModel, [] );
	}

	return ancestors;
};

export const shouldKeepRowInFilteredTree = ( modelId, matches, ancestors, isFiltering ) => {
	if ( ! isFiltering ) {
		return true;
	}

	return matches.has( modelId ) || ancestors.has( modelId );
};

export const isStructureFilterMatch = ( modelId, matches ) => matches.has( modelId );

export const isStructureFilterAncestor = ( modelId, ancestors ) => ancestors.has( modelId );
