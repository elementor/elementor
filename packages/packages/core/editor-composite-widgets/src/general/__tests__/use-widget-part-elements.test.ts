import { createMockElement, createMockElementType, dispatchCommandAfter } from 'test-utils';
import { getElementType, type V1Element } from '@elementor/editor-elements';
import { type PropsSchema } from '@elementor/editor-props';
import { renderHook } from '@testing-library/react';

import { mirrorChildrenToModel } from '../../__tests__/mirror-children-to-model';
import {
	cleanupClosedStructureFixture,
	type ClosedStructureFixture,
	getContainerSpy,
	setupClosedStructureFixture,
	WIDGET_ID,
} from '../../closed-structure/__tests__/closed-structure-fixture';
import { useWidgetPartElements } from '../use-widget-part-elements';
import { actAndFlushFrame } from './act-and-flush-frame';

jest.mock( '@elementor/editor-elements', () => ( {
	...jest.requireActual( '@elementor/editor-elements' ),
	getElementType: jest.fn(),
} ) );

const PARTS = [ 'label' ];

const PARAGRAPH = { $$type: 'string', value: 'Hello' };
const CHANGED_PARAGRAPH = { $$type: 'string', value: 'Changed' };

type WindowWithGetContainer = { elementor: { getContainer: ( id: string ) => V1Element | undefined } };

// In the editor, an element's container and model share one settings model.
const shareSettingsWithModel = ( element: V1Element ) => element.model.set( 'settings', element.settings as never );

describe( 'useWidgetPartElements', () => {
	let fixture: ClosedStructureFixture;

	beforeEach( () => {
		fixture = setupClosedStructureFixture();
		fixture.label.settings.set( 'paragraph', PARAGRAPH );
		shareSettingsWithModel( fixture.label );

		jest.mocked( getElementType ).mockReturnValue(
			createMockElementType( { key: 'e-paragraph', propsSchema: { paragraph: {} } as unknown as PropsSchema } )
		);
	} );

	afterEach( () => {
		cleanupClosedStructureFixture();
	} );

	it( 'should keep the same value when an event did not change any part', async () => {
		// Arrange
		const { result } = renderHook( () => useWidgetPartElements( fixture.root.id, PARTS ) );
		const initialValue = result.current;

		// Act
		await actAndFlushFrame( () => dispatchCommandAfter( 'document/history/undo' ) );

		// Assert
		expect( result.current ).toBe( initialValue );
	} );

	it( "should refresh when a part's settings change", async () => {
		// Arrange
		const { result } = renderHook( () => useWidgetPartElements( fixture.root.id, PARTS ) );
		fixture.label.settings.set( 'paragraph', CHANGED_PARAGRAPH );

		// Act
		await actAndFlushFrame( () =>
			dispatchCommandAfter( 'document/elements/set-settings', { container: fixture.label } )
		);

		// Assert
		expect( result.current.label?.settings.paragraph ).toBe( CHANGED_PARAGRAPH );
	} );

	it( 'should drop a deleted part and restore it when it is created again', async () => {
		// Arrange
		const { result } = renderHook( () => useWidgetPartElements( fixture.root.id, PARTS ) );
		const { children: rootChildren = [] } = fixture.root;
		const labelIndex = rootChildren.indexOf( fixture.label );

		// Act
		rootChildren.splice( labelIndex, 1 );
		await actAndFlushFrame( () =>
			dispatchCommandAfter( 'document/elements/delete', { container: fixture.label } )
		);
		const afterDelete = result.current.label;

		rootChildren.splice( labelIndex, 0, fixture.label );
		await actAndFlushFrame( () => dispatchCommandAfter( 'document/elements/create', { container: fixture.root } ) );

		// Assert
		expect( afterDelete ).toBeNull();
		expect( result.current.label?.element.id ).toBe( fixture.label.id );
	} );

	it.each( [ 'document/history/undo', 'document/history/redo' ] )( 'should refresh after %s', async ( command ) => {
		// Arrange
		const { result } = renderHook( () => useWidgetPartElements( fixture.root.id, PARTS ) );
		const { children: rootChildren = [] } = fixture.root;
		rootChildren.splice( rootChildren.indexOf( fixture.label ), 1 );

		// Act
		await actAndFlushFrame( () => dispatchCommandAfter( command ) );

		// Assert
		expect( result.current.label ).toBeNull();
	} );

	it( 'should read a new part from its model when its create command ends, before it renders', async () => {
		// Arrange
		const { children: rootChildren = [] } = fixture.root;
		const labelIndex = rootChildren.indexOf( fixture.label );
		rootChildren.splice( labelIndex, 1 );
		const { result } = renderHook( () => useWidgetPartElements( fixture.root.id, PARTS ) );
		const beforeCreate = result.current.label;

		getContainerSpy().mockImplementation( ( id: string ) => ( id === fixture.root.id ? fixture.root : undefined ) );

		// Act
		rootChildren.splice( labelIndex, 0, fixture.label );
		await actAndFlushFrame( () => dispatchCommandAfter( 'document/elements/create', { container: fixture.root } ) );

		// Assert
		expect( beforeCreate ).toBeNull();
		expect( result.current.label?.element.id ).toBe( fixture.label.id );
		expect( result.current.label?.settings.paragraph ).toBe( PARAGRAPH );
	} );

	it( 'should read the re-created root after a move, not the old tree', async () => {
		// Arrange
		const { result } = renderHook( () => useWidgetPartElements( fixture.root.id, PARTS ) );
		const movedChildren: V1Element[] = [];
		const movedRoot = mirrorChildrenToModel(
			createMockElement( {
				model: { id: fixture.root.id, part: 'root', widget: { id: WIDGET_ID, version: 1 } },
				children: movedChildren,
			} )
		);
		const movedLabel = createMockElement( {
			model: { id: fixture.label.id, widgetType: 'e-paragraph', part: 'label' },
			settings: { paragraph: CHANGED_PARAGRAPH },
			parent: movedRoot,
		} );
		shareSettingsWithModel( movedLabel );
		movedChildren.push( movedLabel );

		const elementor = ( window as unknown as WindowWithGetContainer ).elementor;
		const getContainer = elementor.getContainer;
		elementor.getContainer = ( id ) =>
			( { [ movedRoot.id ]: movedRoot, [ movedLabel.id ]: movedLabel } )[ id ] ?? getContainer( id );

		// Act
		await actAndFlushFrame( () =>
			dispatchCommandAfter( 'document/elements/set-settings', { container: movedLabel } )
		);

		// Assert
		expect( result.current.label?.settings.paragraph ).toBe( CHANGED_PARAGRAPH );
	} );
} );
