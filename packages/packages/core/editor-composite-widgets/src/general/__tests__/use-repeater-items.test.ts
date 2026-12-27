import { dispatchCommandAfter } from 'test-utils';
import { renderHook } from '@testing-library/react';

import { useRepeaterItems } from '../use-repeater-items';
import { actAndFlushFrame } from './act-and-flush-frame';
import {
	cleanupRepeaterFixture,
	FEATURES_REPEATER,
	type RepeaterFixture,
	setupRepeaterFixture,
} from './repeater-fixture';

describe( 'useRepeaterItems', () => {
	let fixture: RepeaterFixture;

	beforeEach( () => {
		fixture = setupRepeaterFixture();
	} );

	afterEach( () => {
		cleanupRepeaterFixture();
	} );

	it( 'should keep the same items when undo did not change them', async () => {
		// Arrange
		const { result } = renderHook( () => useRepeaterItems( fixture.root.id, FEATURES_REPEATER ) );
		const initialItems = result.current;

		// Act
		await actAndFlushFrame( () => dispatchCommandAfter( 'document/history/undo' ) );

		// Assert
		expect( result.current ).toBe( initialItems );
		expect( result.current ).toEqual( fixture.items.map( ( { id } ) => ( { id } ) ) );
	} );

	it( 'should refresh when undo removes an item', async () => {
		// Arrange
		const { result } = renderHook( () => useRepeaterItems( fixture.root.id, FEATURES_REPEATER ) );
		const [ firstItem ] = fixture.items;
		fixture.features.model.set( 'elements', [ firstItem.model ] as never );

		// Act
		await actAndFlushFrame( () => dispatchCommandAfter( 'document/history/undo' ) );

		// Assert
		expect( result.current ).toEqual( [ { id: firstItem.id } ] );
	} );

	it( 'should list the items of a restored container before it renders', async () => {
		// Arrange
		const { children: rootChildren = [] } = fixture.root;
		rootChildren.splice( rootChildren.indexOf( fixture.features ), 1 );
		const { result } = renderHook( () => useRepeaterItems( fixture.root.id, FEATURES_REPEATER ) );

		// Act
		await actAndFlushFrame( () => dispatchCommandAfter( 'document/elements/create' ) );

		// Assert
		expect( result.current ).toEqual( fixture.items.map( ( { id } ) => ( { id } ) ) );
	} );

	it( 'should read the items once per frame when several events fire together', async () => {
		// Arrange
		const { result } = renderHook( () => useRepeaterItems( fixture.root.id, FEATURES_REPEATER ) );
		const [ firstItem ] = fixture.items;
		fixture.features.model.set( 'elements', [ firstItem.model ] as never );

		// Act
		dispatchCommandAfter( 'document/elements/delete' );
		const beforeFrame = result.current;
		await actAndFlushFrame( () => dispatchCommandAfter( 'document/elements/delete' ) );

		// Assert
		expect( beforeFrame ).toHaveLength( fixture.items.length );
		expect( result.current ).toEqual( [ { id: firstItem.id } ] );
	} );
} );
