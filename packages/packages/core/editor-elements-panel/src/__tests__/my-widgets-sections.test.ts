import { type ComponentType } from 'react';

import type * as MyWidgetsSectionsApi from '../my-widgets-sections';

const DefaultSection: ComponentType = () => null;
const OverrideSection: ComponentType = () => null;
const OtherSection: ComponentType = () => null;

describe( 'my widgets sections', () => {
	let api: typeof MyWidgetsSectionsApi;

	beforeEach( () => {
		jest.isolateModules( () => {
			api = require( '../my-widgets-sections' );
		} );
	} );

	it( 'should keep sections in registration order', () => {
		// Act.
		api.registerMyWidgetsSection( { id: 'first', title: 'First', component: DefaultSection } );
		api.registerMyWidgetsSection( { id: 'second', title: 'Second', component: OtherSection } );

		// Assert.
		expect( api.getMyWidgetsSections().map( ( { id } ) => id ) ).toEqual( [ 'first', 'second' ] );
	} );

	it( 'should let a lower priority override an existing section and keep its position', () => {
		// Arrange.
		api.registerMyWidgetsSection( { id: 'my-elements', title: 'Core', component: DefaultSection } );
		api.registerMyWidgetsSection( { id: 'other', title: 'Other', component: OtherSection } );

		// Act.
		api.registerMyWidgetsSection( { id: 'my-elements', title: 'Pro', component: OverrideSection, priority: 1 } );

		// Assert.
		expect( api.getMyWidgetsSections() ).toEqual( [
			{ id: 'my-elements', title: 'Pro', component: OverrideSection, priority: 1 },
			{ id: 'other', title: 'Other', component: OtherSection, priority: 10 },
		] );
	} );

	it( 'should ignore a later registration with a higher priority', () => {
		// Arrange.
		api.registerMyWidgetsSection( { id: 'my-elements', title: 'Pro', component: OverrideSection, priority: 1 } );

		// Act.
		api.registerMyWidgetsSection( { id: 'my-elements', title: 'Core', component: DefaultSection } );

		// Assert.
		expect( api.getMyWidgetsSections()[ 0 ].component ).toBe( OverrideSection );
	} );
} );
