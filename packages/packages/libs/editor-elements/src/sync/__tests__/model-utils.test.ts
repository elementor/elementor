import { createMockElement } from 'test-utils';

import { findChildrenRecursive, type V1Model } from '../model-utils';

function createModel( id: string, children: V1Model[] = [], slot = false ): V1Model {
	return createMockElement( { model: { id, slot, elements: children as never } } ).model;
}

describe( 'findChildrenRecursive', () => {
	const leaf = createModel( 'match-leaf' );
	const inSlot = createModel( 'match-in-slot' );
	const slot = createModel( 'match-slot', [ inSlot ], true );
	const branch = createModel( 'match-branch', [ leaf ] );
	const root = createModel( 'match-root', [ branch, createModel( 'other' ), slot ] );

	const isMatch = ( model: V1Model ) => String( model.get( 'id' ) ).startsWith( 'match' );

	it( 'should return every matching descendant in document order, without the model itself', () => {
		// Act
		const found = findChildrenRecursive( root, isMatch );

		// Assert
		expect( found.map( ( { model } ) => model.get( 'id' ) ) ).toEqual( [
			'match-branch',
			'match-leaf',
			'match-slot',
			'match-in-slot',
		] );
	} );

	it( 'should match but not descend into children that fail shouldDescend', () => {
		// Act
		const found = findChildrenRecursive( root, isMatch, ( model ) => ! model.get( 'slot' ) );

		// Assert
		expect( found.map( ( { model } ) => model.get( 'id' ) ) ).toEqual( [
			'match-branch',
			'match-leaf',
			'match-slot',
		] );
	} );
} );
