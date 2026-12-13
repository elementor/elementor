import * as React from 'react';
import { createMockElementType, renderWithTheme } from 'test-utils';
import { ElementProvider } from '@elementor/editor-editing-panel';
import { type Control } from '@elementor/editor-elements';
import { type PropType } from '@elementor/editor-props';
import { act, fireEvent, screen } from '@testing-library/react';

import {
	cleanupClosedStructureFixture,
	type ClosedStructureFixture,
	setupClosedStructureFixture,
	WIDGET_ID,
} from '../../closed-structure/__tests__/closed-structure-fixture';
import { type CompositeWidgetSettingField, type CompositeWidgetSettings } from '../../types';
import { writeWidgetConfig } from '../../widget-settings/widget-config';
import { WidgetSettingField } from '../widget-setting-field';

const DYNAMIC_VALUE = { $$type: 'dynamic', value: { name: 'post-title', settings: {} } };
const STORED_DURATION = { $$type: 'number', value: 3 };

const mockHistory = { undoLast: () => {} };

jest.mock( '@elementor/editor-v1-adapters', () => ( {
	...jest.requireActual( '@elementor/editor-v1-adapters' ),
	__privateRunCommandSync: jest.fn(),
	undoable: jest.fn( ( actions ) => ( payload: unknown ) => {
		const previous = actions.do( payload );

		mockHistory.undoLast = () => actions.undo( payload, previous );

		return previous;
	} ),
} ) );

jest.mock( '@elementor/editor-documents', () => ( {
	setDocumentModifiedStatus: jest.fn(),
} ) );

jest.mock( '@elementor/editor-elements', () => ( {
	...jest.requireActual( '@elementor/editor-elements' ),
	getElementLabel: jest.fn( () => 'Flexbox' ),
} ) );

jest.mock( '@elementor/editor-editing-panel', () => {
	const actual = jest.requireActual( '@elementor/editor-editing-panel' );
	const { createElement } = jest.requireActual( 'react' );
	const { useBoundProp } = jest.requireActual( '@elementor/editor-controls' );

	const ProbeControl = ( { control }: { control: Control } ) => {
		const { element } = actual.useElement();
		const { value, setValue, bind, propType } = useBoundProp();

		return createElement(
			'button',
			{ onClick: () => setValue( { $$type: 'number', value: 5 } ) },
			`${ control.value.label }: ${ control.value.type } ${ bind } (${ propType.key }) -> ${
				element.id
			}: ${ JSON.stringify( value ) }`
		);
	};

	return {
		...actual,
		SettingsControl: ( { control }: { control: Control } ) =>
			createElement(
				actual.SettingsField,
				{ bind: control.value.bind, propDisplayName: control.value.label },
				createElement( ProbeControl, { control } )
			),
	};
} );

const NUMBER_PROP_TYPE = { kind: 'plain', key: 'number', default: null, meta: {}, settings: {} } as PropType;

const DURATION_CONTROL: Control = {
	type: 'control',
	value: { bind: 'duration', label: 'Duration', type: 'number', props: {} },
};

const SETTINGS: CompositeWidgetSettings = {
	schema: { duration: NUMBER_PROP_TYPE },
	controls: [ DURATION_CONTROL ],
};

const FIELD: CompositeWidgetSettingField = { label: 'Animation duration', target: { setting: 'duration' } };

describe( '<WidgetSettingField />', () => {
	let fixture: ClosedStructureFixture;

	beforeEach( () => {
		fixture = setupClosedStructureFixture();
		fixture.root.view = { render: jest.fn() } as unknown as typeof fixture.root.view;
		fixture.root.model.set( 'widget', { id: WIDGET_ID, version: 1, values: { presets: { tone: 'dark' } } } );
	} );

	afterEach( () => {
		cleanupClosedStructureFixture();
		sessionStorage.clear();
	} );

	const renderField = ( field: CompositeWidgetSettingField = FIELD ) =>
		renderWithTheme(
			<ElementProvider
				element={ { id: fixture.root.id, type: 'e-flexbox' } }
				elementType={ createMockElementType( { key: 'e-flexbox' } ) }
				settings={ {} }
			>
				<WidgetSettingField field={ field } settings={ SETTINGS } title="Timer" />
			</ElementProvider>
		);

	it( "should render the setting's control with the field label and prop type, in the root's context", () => {
		// Act
		renderField();

		// Assert
		expect(
			screen.getByText( `Animation duration: number duration (number) -> ${ fixture.root.id }: null` )
		).toBeInTheDocument();
	} );

	it( "should write the value to the root marker's config and keep the marker's other keys", () => {
		// Arrange
		renderField();

		// Act
		fireEvent.click( screen.getByRole( 'button' ) );

		// Assert
		expect( fixture.root.model.get( 'widget' ) ).toEqual( {
			id: WIDGET_ID,
			version: 1,
			values: { presets: { tone: 'dark' } },
			config: { duration: { $$type: 'number', value: 5 } },
		} );
		expect( fixture.root.model.get( 'settings' ) ).toBeUndefined();
	} );

	it( 'should show the stored value, dynamic values included, and follow marker changes', () => {
		// Arrange
		renderField();

		// Act
		act( () => writeWidgetConfig( fixture.root.id, { duration: DYNAMIC_VALUE } ) );

		// Assert
		expect( screen.getByRole( 'button' ) ).toHaveTextContent( JSON.stringify( DYNAMIC_VALUE ) );
	} );

	it( 'should restore the previous value on undo, in the marker and in the field', () => {
		// Arrange
		writeWidgetConfig( fixture.root.id, { duration: STORED_DURATION } );
		renderField();
		fireEvent.click( screen.getByRole( 'button' ) );

		// Act
		act( () => mockHistory.undoLast() );

		// Assert
		expect( fixture.root.model.get( 'widget' ) ).toMatchObject( { config: { duration: STORED_DURATION } } );
		expect( screen.getByRole( 'button' ) ).toHaveTextContent( JSON.stringify( STORED_DURATION ) );
	} );

	it( 'should render nothing when the setting has no control', () => {
		// Act
		renderField( { label: 'Missing', target: { setting: 'missing' } } );

		// Assert
		expect( screen.queryByRole( 'button' ) ).not.toBeInTheDocument();
	} );
} );
