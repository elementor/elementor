import { type ComponentType } from 'react';

const DefaultSection: ComponentType = () => null;
const OverrideSection: ComponentType = () => null;
const OtherSection: ComponentType = () => null;

describe( 'my library sections', () => {
	let api: typeof import('../my-library-sections');

	beforeEach( () => {
		jest.isolateModules( () => {
			api = require( '../my-library-sections' );
		} );
	} );

	it( 'should keep sections in registration order', () => {
		// Act.
		api.registerMyLibrarySection( { id: 'first', title: 'First', component: DefaultSection } );
		api.registerMyLibrarySection( { id: 'second', title: 'Second', component: OtherSection } );

		// Assert.
		expect( api.getMyLibrarySections().map( ( { id } ) => id ) ).toEqual( [ 'first', 'second' ] );
	} );

	it( 'should let a lower priority override an existing section and keep its position', () => {
		// Arrange.
		api.registerMyLibrarySection( { id: 'my-elements', title: 'Core', component: DefaultSection } );
		api.registerMyLibrarySection( { id: 'other', title: 'Other', component: OtherSection } );

		// Act.
		api.registerMyLibrarySection( { id: 'my-elements', title: 'Pro', component: OverrideSection, priority: 1 } );

		// Assert.
		expect( api.getMyLibrarySections() ).toEqual( [
			{ id: 'my-elements', title: 'Pro', component: OverrideSection, priority: 1 },
			{ id: 'other', title: 'Other', component: OtherSection, priority: 10 },
		] );
	} );

	it( 'should ignore a later registration with a higher priority', () => {
		// Arrange.
		api.registerMyLibrarySection( { id: 'my-elements', title: 'Pro', component: OverrideSection, priority: 1 } );

		// Act.
		api.registerMyLibrarySection( { id: 'my-elements', title: 'Core', component: DefaultSection } );

		// Assert.
		expect( api.getMyLibrarySections()[ 0 ].component ).toBe( OverrideSection );
	} );
} );
