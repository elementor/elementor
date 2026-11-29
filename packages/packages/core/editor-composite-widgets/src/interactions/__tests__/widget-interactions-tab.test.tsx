import * as React from 'react';
import { createMockElementType, dispatchCommandAfter, renderWithTheme } from 'test-utils';
import { ElementProvider } from '@elementor/editor-editing-panel';
import { act, screen } from '@testing-library/react';

import { setCompositeWidgetDefinitions } from '../../__tests__/set-composite-widget-definitions';
import {
	cleanupClosedStructureFixture,
	type ClosedStructureFixture,
	setupClosedStructureFixture,
	WIDGET_DEFINITION,
	WIDGET_ID,
} from '../../closed-structure/__tests__/closed-structure-fixture';
import { type CompositeWidgetInteractionsEntry } from '../../types';
import { WidgetInteractionsTab } from '../widget-interactions-tab';

jest.mock( '@elementor/editor-interactions', () => ( {
	InteractionsTab: ( { elementId, label }: { elementId: string; label?: string } ) => (
		<div>{ `${ label ?? 'Root' } -> ${ elementId }` }</div>
	),
} ) );

const INTERACTIONS: CompositeWidgetInteractionsEntry[] = [
	{ label: 'Text', part: 'label' },
	{ label: 'Icon', part: 'icon' },
	{ label: 'Panel', part: 'tab_content' },
];

const renderTab = ( fixture: ClosedStructureFixture ) =>
	renderWithTheme(
		<ElementProvider
			element={ { id: fixture.root.id, type: 'e-flexbox' } }
			elementType={ createMockElementType( { key: 'e-flexbox' } ) }
			settings={ {} }
		>
			<WidgetInteractionsTab />
		</ElementProvider>
	);

const getSectionTexts = () => screen.getAllByText( / -> / ).map( ( section ) => section.textContent );

describe( '<WidgetInteractionsTab />', () => {
	let fixture: ClosedStructureFixture;

	beforeEach( () => {
		fixture = setupClosedStructureFixture();

		setCompositeWidgetDefinitions( { [ WIDGET_ID ]: { ...WIDGET_DEFINITION, interactions: INTERACTIONS } } );
	} );

	afterEach( () => {
		cleanupClosedStructureFixture();
	} );

	it( "should render the root's interactions first, then a section per present declared part", () => {
		// Act
		renderTab( fixture );

		// Assert
		expect( getSectionTexts() ).toEqual( [
			`Root -> ${ fixture.root.id }`,
			`Text -> ${ fixture.label.id }`,
			`Panel -> ${ fixture.slot.id }`,
		] );
	} );

	it( 'should number the sections of a part that has more than one instance', () => {
		// Arrange
		fixture.unnamedNode.model.set( 'part', 'label' );

		// Act
		renderTab( fixture );

		// Assert
		expect( getSectionTexts() ).toEqual( [
			`Root -> ${ fixture.root.id }`,
			`Text 1 -> ${ fixture.label.id }`,
			`Text 2 -> ${ fixture.unnamedNode.id }`,
			`Panel -> ${ fixture.slot.id }`,
		] );
	} );

	it( 'should hide the section of a part that is deleted', () => {
		// Arrange
		renderTab( fixture );
		const { children: rootChildren = [] } = fixture.root;

		// Act
		rootChildren.splice( rootChildren.indexOf( fixture.label ), 1 );
		act( () => dispatchCommandAfter( 'document/elements/delete', { container: fixture.label } ) );

		// Assert
		expect( getSectionTexts() ).toEqual( [ `Root -> ${ fixture.root.id }`, `Panel -> ${ fixture.slot.id }` ] );
	} );

	it( "should render only the root's interactions for a definition without interactions", () => {
		// Arrange
		setCompositeWidgetDefinitions( { [ WIDGET_ID ]: WIDGET_DEFINITION } );

		// Act
		renderTab( fixture );

		// Assert
		expect( getSectionTexts() ).toEqual( [ `Root -> ${ fixture.root.id }` ] );
	} );
} );
