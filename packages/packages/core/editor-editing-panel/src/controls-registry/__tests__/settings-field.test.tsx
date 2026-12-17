import * as React from 'react';
import { act } from 'react';
import {
	createMockElementType,
	createMockPropType,
	mockHistoryManager,
	renderControl,
	renderWithTheme,
} from 'test-utils';
import { useBoundProp } from '@elementor/editor-controls';
import { getElementLabel, getElementSettings, updateElementSettings } from '@elementor/editor-elements';
import {
	type AnyTransformable,
	type Dependency,
	numberPropTypeUtil,
	type PropsSchema,
	type PropType,
	type PropValue,
	stringPropTypeUtil,
} from '@elementor/editor-props';
import { useActiveBreakpoint, useBreakpoints } from '@elementor/editor-responsive';
import { fireEvent, screen } from '@testing-library/react';
import { __ } from '@wordpress/i18n';

import { mockElement } from '../../__tests__/utils';
import { ElementProvider } from '../../contexts/element-context';
import { type SettingsFieldStore, SettingsFieldStoreProvider } from '../../contexts/settings-field-store-context';
import { SettingsFieldTargetsProvider } from '../../contexts/settings-field-targets-context';
import { SettingsField } from '../settings-field';

jest.mock( '@elementor/editor-elements', () => ( {
	...jest.requireActual( '@elementor/editor-elements' ),
	updateElementSettings: jest.fn(),
	getElementLabel: jest.fn(),
	getElementSettings: jest.fn(),
} ) );
jest.mock( '@elementor/editor-documents', () => ( {
	setDocumentModifiedStatus: jest.fn(),
} ) );
jest.mock( '@elementor/editor-responsive', () => ( {
	useActiveBreakpoint: jest.fn( () => 'desktop' ),
	useBreakpoints: jest.fn( () => [ { id: 'desktop' }, { id: 'tablet' }, { id: 'mobile' } ] ),
} ) );

const bind = 'text';
const otherBind = 'other';
const arrBind = 'arr';
const objBind = 'obj';
const boolBind = 'bool';
const boolBindWithDefaultTrue = 'boolWithDefaultTrue';

const dependencyTestCases: {
	desc: string;
	dependencies: Dependency;
	values: Record< string, PropValue >;
	enabled: boolean;
}[] = [
	{
		desc: 'should detect default value and disable if dependency is not met (boolean -> false)',
		dependencies: {
			relation: 'or',
			terms: [ { path: [ boolBindWithDefaultTrue ], operator: 'eq', value: false } ],
		},
		values: {
			[ bind ]: { $$type: 'string', value: 'foo' },
			[ boolBindWithDefaultTrue ]: null,
		},
		enabled: false,
	},
	{
		desc: 'should detect default value and enable if dependency is met (boolean -> true)',
		dependencies: {
			relation: 'or',
			terms: [ { path: [ boolBindWithDefaultTrue ], operator: 'eq', value: true } ],
		},
		values: {
			[ bind ]: { $$type: 'string', value: 'foo' },
			[ boolBindWithDefaultTrue ]: null,
		},
		enabled: true,
	},
	{
		desc: 'should disable if ne dependency is met (string)',
		dependencies: {
			relation: 'or',
			terms: [ { path: [ bind ], operator: 'ne', value: 'disable-me' } ],
		},
		values: {
			[ bind ]: { $$type: 'string', value: 'disable-me' },
			[ otherBind ]: { $$type: 'number', value: 123 },
			[ arrBind ]: { $$type: 'array', value: [] },
			[ objBind ]: { $$type: 'object', value: { a: { $$type: 'string', value: 'bar' } } },
		},
		enabled: false,
	},
	{
		desc: 'should disable if ne dependency is met (number)',
		dependencies: { relation: 'or', terms: [ { path: [ otherBind ], operator: 'ne', value: 123 } ] },
		values: {
			[ bind ]: { $$type: 'string', value: 'foo' },
			[ otherBind ]: { $$type: 'number', value: 123 },
			[ arrBind ]: { $$type: 'array', value: [] },
			[ objBind ]: { $$type: 'object', value: { a: { $$type: 'string', value: 'bar' } } },
		},
		enabled: false,
	},
	{
		desc: 'should disable if ne dependency is met (object inner)',
		dependencies: {
			relation: 'or',
			terms: [ { path: [ objBind, 'a' ], operator: 'ne', value: 'bar' } ],
		},
		values: {
			[ bind ]: { $$type: 'string', value: 'foo' },
			[ otherBind ]: { $$type: 'number', value: 0 },
			[ arrBind ]: { $$type: 'array', value: [] },
			[ objBind ]: { $$type: 'object', value: { a: { $$type: 'string', value: 'bar' } } },
		},
		enabled: false,
	},
	{
		desc: 'should disable if array does not contains value',
		dependencies: {
			relation: 'or',
			terms: [ { path: [ arrBind ], operator: 'ncontains', value: 'foo' } ],
		},
		values: {
			[ bind ]: { $$type: 'string', value: 'foo' },
			[ otherBind ]: { $$type: 'number', value: 0 },
			[ arrBind ]: { $$type: 'array', value: [ 'foo', 'bar' ] },
			[ objBind ]: { $$type: 'object', value: { a: 'baz' } },
		},
		enabled: false,
	},
	{
		desc: 'should not disable if dependency is not met',
		dependencies: { relation: 'or', terms: [ { path: [ bind ], operator: 'ne', value: 'nope' } ] },
		values: {
			[ bind ]: { $$type: 'string', value: 'foo' },
			[ otherBind ]: { $$type: 'number', value: 0 },
			[ arrBind ]: {
				$$type: 'array',
				value: [ 'foo', 'bar' ],
			},
			[ objBind ]: { $$type: 'object', value: { a: 'baz' } },
		},
		enabled: true,
	},
	{
		desc: 'should disable if OR of eq and ne is met',
		dependencies: {
			relation: 'or',
			terms: [
				{ path: [ bind ], operator: 'ne', value: 'foo' },
				{ path: [ otherBind ], operator: 'eq', value: 0 },
			],
		},
		values: {
			[ bind ]: { $$type: 'string', value: 'foo' },
			[ otherBind ]: { $$type: 'number', value: 123 },
			[ arrBind ]: { $$type: 'array', value: [] },
			[ objBind ]: { $$type: 'object', value: { a: { $$type: 'string', value: 'bar' } } },
		},
		enabled: false,
	},
	{
		desc: 'should disable if And of nin and not_exist is met',
		dependencies: {
			relation: 'and',
			terms: [
				{ path: [ bind ], operator: 'nin', value: [ 'foo', 'bar' ] },
				{ path: [ otherBind ], operator: 'not_exist', value: true },
			],
		},
		values: {
			[ bind ]: { $$type: 'string', value: 'baz' },
			[ otherBind ]: { $$type: 'number', value: 1 },
			[ arrBind ]: { $$type: 'array', value: [] },
			[ objBind ]: { $$type: 'object', value: { a: 'baz' } },
		},
		enabled: false,
	},
	{
		desc: 'should disable if nested AND/OR is met',
		dependencies: {
			relation: 'and',
			terms: [
				{
					relation: 'or',

					terms: [
						{ path: [ bind ], operator: 'ne', value: 'foo' },
						{ path: [ otherBind ], operator: 'lt', value: 100 },
					],
				},
				{ path: [ arrBind ], operator: 'ncontains', value: 'baz' },
			],
		},
		values: {
			[ bind ]: { $$type: 'string', value: 'foo' },
			[ otherBind ]: { $$type: 'number', value: 150 },
			[ arrBind ]: { $$type: 'array', value: [ 'baz', 'bar' ] },
			[ objBind ]: { $$type: 'object', value: { a: 'bar' } },
		},
		enabled: false,
	},
	{
		desc: 'should disable if contains on array is met',
		dependencies: {
			relation: 'or',
			terms: [ { path: [ arrBind ], operator: 'contains', value: 'nope' } ],
		},
		values: {
			[ bind ]: { $$type: 'string', value: 'foo' },
			[ otherBind ]: { $$type: 'number', value: 0 },
			[ arrBind ]: { $$type: 'array', value: [ 'foo', 'bar' ] },
			[ objBind ]: { $$type: 'object', value: { a: 'baz' } },
		},
		enabled: false,
	},
	{
		desc: 'should disable if exists is met',
		dependencies: {
			relation: 'or',
			terms: [ { path: [ otherBind ], operator: 'exists', value: true } ],
		},
		values: {
			[ bind ]: { $$type: 'string', value: 'foo' },
			[ otherBind ]: undefined,
			[ arrBind ]: { $$type: 'array', value: [] },
			[ objBind ]: { $$type: 'object', value: { a: 'baz' } },
		},
		enabled: false,
	},
];

describe( '<SettingsField />', () => {
	const historyMock = mockHistoryManager();

	const defaultSettings = {
		text: {
			$$type: 'string',
			value: 'Hello, World!',
		},
	};

	beforeEach( () => {
		historyMock.beforeEach();

		jest.useFakeTimers();

		jest.mocked( getElementLabel ).mockImplementation( ( id ) => {
			return id === '1' ? 'Test Element' : 'Unknown Element';
		} );
	} );

	afterEach( () => {
		historyMock.afterEach();
		jest.clearAllMocks();
	} );

	it( 'should set the initial value', () => {
		// Arrange.
		const element = mockElement();
		const elementType = createMockElementType( {
			propsSchema: {
				[ bind ]: createMockPropType( { kind: 'plain' } ),
			},
		} );

		// Act.
		renderWithTheme(
			<ElementProvider element={ element } elementType={ elementType } settings={ defaultSettings }>
				<SettingsField bind={ bind } propDisplayName={ __( 'Test Prop', 'elementor' ) }>
					<MockControl />
				</SettingsField>
			</ElementProvider>
		);

		// Assert.
		expect( screen.getByRole( 'textbox', { name: bind } ) ).toHaveValue( 'Hello, World!' );
	} );

	it( 'should set the default from schema as the initial value', () => {
		// Arrange.
		const element = mockElement( { id: '1', type: 'mockText' } );
		const elementType = createMockElementType( {
			propsSchema: {
				[ bind ]: createMockPropType( {
					kind: 'plain',
					default: { $$type: 'string', value: 'Default Value' },
				} ),
			},
		} );

		// Act.
		renderWithTheme(
			<ElementProvider element={ element } elementType={ elementType } settings={ {} }>
				<SettingsField bind={ bind } propDisplayName={ __( 'Text', 'elementor' ) }>
					<MockControl />
				</SettingsField>
			</ElementProvider>
		);

		// Assert.
		expect( screen.getByRole( 'textbox', { name: bind } ) ).toHaveValue( 'Default Value' );
	} );

	it( 'should pass the updated payload when input value changes', () => {
		// Arrange.
		const element = mockElement();
		const elementType = createMockElementType( {
			propsSchema: {
				[ bind ]: createMockPropType( { kind: 'plain' } ),
			},
		} );

		// Act.
		renderWithTheme(
			<ElementProvider element={ element } elementType={ elementType } settings={ {} }>
				<SettingsField bind={ bind } propDisplayName={ __( 'Text', 'elementor' ) }>
					<MockControl />
				</SettingsField>
			</ElementProvider>
		);

		const input = screen.getByRole( 'textbox', { name: bind } );
		const newValue = { $$type: 'string', value: 'Goodbye, World!' };

		fireEvent.change( input, { target: { value: newValue.value } } );

		// Assert.
		expect( jest.mocked( updateElementSettings ) ).toHaveBeenCalledWith( {
			id: element.id,
			props: { [ bind ]: newValue },
			withHistory: false,
		} );
	} );

	describe( 'Settings history', () => {
		it( 'should write every target in one history step and restore each on undo', () => {
			// Arrange.
			const element = mockElement( { id: '1' } );
			const elementType = createMockElementType( {
				propsSchema: {
					[ bind ]: createMockPropType( { kind: 'plain' } ),
				},
			} );
			const previousValues: Record< string, AnyTransformable > = {
				'1': { $$type: 'string', value: 'First' },
				'2': { $$type: 'string', value: 'Second' },
			};
			jest.mocked( getElementSettings ).mockImplementation(
				( id ) => ( { [ bind ]: previousValues[ id ] } ) as never
			);

			renderWithTheme(
				<ElementProvider
					element={ element }
					elementType={ elementType }
					settings={ { [ bind ]: previousValues[ '1' ] } }
				>
					<SettingsFieldTargetsProvider elementIds={ [ '1', '2' ] }>
						<SettingsField bind={ bind } propDisplayName={ __( 'Text', 'elementor' ) }>
							<MockControl />
						</SettingsField>
					</SettingsFieldTargetsProvider>
				</ElementProvider>
			);

			// Act.
			fireEvent.change( screen.getByRole( 'textbox', { name: bind } ), { target: { value: 'Shared' } } );
			jest.runAllTimers();

			// Assert.
			const shared = { [ bind ]: { $$type: 'string', value: 'Shared' } };

			expect( jest.mocked( updateElementSettings ) ).toHaveBeenCalledWith( {
				id: '1',
				props: shared,
				withHistory: false,
			} );
			expect( jest.mocked( updateElementSettings ) ).toHaveBeenCalledWith( {
				id: '2',
				props: shared,
				withHistory: false,
			} );
			expect( historyMock.instance.get()?.title ).toBe( 'Test Element' );

			// Act.
			jest.mocked( updateElementSettings ).mockClear();
			act( () => {
				historyMock.instance.undo();
			} );

			// Assert.
			expect( jest.mocked( updateElementSettings ) ).toHaveBeenCalledWith( {
				id: '1',
				props: { [ bind ]: previousValues[ '1' ] },
				withHistory: false,
			} );
			expect( jest.mocked( updateElementSettings ) ).toHaveBeenCalledWith( {
				id: '2',
				props: { [ bind ]: previousValues[ '2' ] },
				withHistory: false,
			} );
		} );

		it( 'should support undo/redo for setting update', () => {
			// Arrange.
			const element = mockElement( { id: '1' } );
			const elementType = createMockElementType( {
				propsSchema: {
					[ bind ]: createMockPropType( { kind: 'plain' } ),
				},
			} );

			const initialValue = { $$type: 'string', value: 'Initial Value' };
			jest.mocked( getElementSettings ).mockReturnValue( { [ bind ]: initialValue } );

			renderWithTheme(
				<ElementProvider
					element={ element }
					elementType={ elementType }
					settings={ { [ bind ]: initialValue } }
				>
					<SettingsField bind={ bind } propDisplayName={ __( 'Text', 'elementor' ) }>
						<MockControl />
					</SettingsField>
				</ElementProvider>
			);

			// Act - Update setting.
			const input = screen.getByRole( 'textbox', { name: bind } );
			const newValue = { $$type: 'string', value: 'New Value' };

			fireEvent.change( input, { target: { value: newValue.value } } );

			jest.runAllTimers();

			// Assert - Setting updated and history created.
			expect( jest.mocked( updateElementSettings ) ).toHaveBeenCalledWith( {
				id: '1',
				props: { text: { $$type: 'string', value: 'New Value' } },
				withHistory: false,
			} );

			const historyItem = historyMock.instance.get();
			expect( historyItem?.title ).toBe( 'Test Element' );
			expect( historyItem?.subTitle ).toBe( 'Text edited' );

			// Act - Undo.
			act( () => {
				historyMock.instance.undo();
			} );

			// Assert - Previous value restored.
			expect( jest.mocked( updateElementSettings ) ).toHaveBeenCalledWith( {
				id: '1',
				props: { text: { $$type: 'string', value: 'Initial Value' } },
				withHistory: false,
			} );

			// Act - Redo.
			act( () => {
				historyMock.instance.redo();
			} );

			// Assert - New value re-applied.
			expect( jest.mocked( updateElementSettings ) ).toHaveBeenCalledWith( {
				id: '1',
				props: { text: { $$type: 'string', value: 'New Value' } },
				withHistory: false,
			} );
		} );

		it( 'should read and write through the provided store, undo included', () => {
			// Arrange.
			const element = mockElement( { id: '1' } );
			const elementType = createMockElementType( {
				propsSchema: {
					[ bind ]: createMockPropType( { kind: 'plain' } ),
				},
			} );
			const initialValue = { $$type: 'string', value: 'Initial Value' };
			const store: SettingsFieldStore = {
				read: jest.fn( () => ( { [ bind ]: initialValue } ) ),
				write: jest.fn(),
			};

			renderWithTheme(
				<ElementProvider
					element={ element }
					elementType={ elementType }
					settings={ { [ bind ]: initialValue } }
				>
					<SettingsFieldStoreProvider store={ store }>
						<SettingsField bind={ bind } propDisplayName={ __( 'Text', 'elementor' ) }>
							<MockControl />
						</SettingsField>
					</SettingsFieldStoreProvider>
				</ElementProvider>
			);

			// Act.
			fireEvent.change( screen.getByRole( 'textbox', { name: bind } ), { target: { value: 'New Value' } } );
			jest.runAllTimers();

			act( () => {
				historyMock.instance.undo();
			} );

			// Assert.
			expect( store.read ).toHaveBeenCalledWith( '1', [ bind ] );
			expect( store.write ).toHaveBeenNthCalledWith( 1, '1', {
				[ bind ]: { $$type: 'string', value: 'New Value' },
			} );
			expect( store.write ).toHaveBeenNthCalledWith( 2, '1', { [ bind ]: initialValue } );
			expect( jest.mocked( updateElementSettings ) ).not.toHaveBeenCalled();
		} );
	} );
} );

describe( '<SettingsField /> responsive binding', () => {
	const historyMock = mockHistoryManager();
	const slidesBind = 'slides_per_view';
	const numberPropType = createMockPropType( { kind: 'plain', key: 'number' } );
	const responsivePropType = createMockPropType( {
		kind: 'object',
		key: 'responsive',
		shape: {
			mobile: numberPropType,
			tablet: numberPropType,
			desktop: numberPropType,
		},
	} );

	beforeEach( () => {
		historyMock.beforeEach();
		jest.mocked( useActiveBreakpoint ).mockReturnValue( 'desktop' );
		jest.mocked( useBreakpoints ).mockReturnValue( [
			{ id: 'desktop', label: 'Desktop' },
			{ id: 'tablet', label: 'Tablet' },
			{ id: 'mobile', label: 'Mobile' },
		] );
	} );

	afterEach( () => {
		historyMock.afterEach();
		jest.clearAllMocks();
	} );

	it( 'writes desktop into the responsive map at the settings root', () => {
		const element = mockElement();
		const elementType = createMockElementType( {
			propsSchema: {
				[ slidesBind ]: responsivePropType,
			},
		} );
		const settings = {
			[ slidesBind ]: {
				$$type: 'responsive',
				value: {
					desktop: { $$type: 'number', value: 3 },
				},
			},
		};

		renderWithTheme(
			<ElementProvider element={ element } elementType={ elementType } settings={ settings }>
				<SettingsField bind={ slidesBind } propDisplayName={ __( 'Slides Per View', 'elementor' ) }>
					<MockNumberControl />
				</SettingsField>
			</ElementProvider>
		);

		fireEvent.change( screen.getByRole( 'spinbutton' ), { target: { value: '4' } } );

		expect( jest.mocked( updateElementSettings ) ).toHaveBeenCalledWith( {
			id: element.id,
			props: {
				[ slidesBind ]: {
					$$type: 'responsive',
					value: {
						desktop: { $$type: 'number', value: 4 },
					},
				},
			},
			withHistory: false,
		} );
	} );

	it( 'writes only the active tablet key', () => {
		jest.mocked( useActiveBreakpoint ).mockReturnValue( 'tablet' );

		const element = mockElement();
		const elementType = createMockElementType( {
			propsSchema: {
				[ slidesBind ]: responsivePropType,
			},
		} );
		const settings = {
			[ slidesBind ]: {
				$$type: 'responsive',
				value: {
					desktop: { $$type: 'number', value: 3 },
				},
			},
		};

		renderWithTheme(
			<ElementProvider element={ element } elementType={ elementType } settings={ settings }>
				<SettingsField bind={ slidesBind } propDisplayName={ __( 'Slides Per View', 'elementor' ) }>
					<MockNumberControl />
				</SettingsField>
			</ElementProvider>
		);

		fireEvent.change( screen.getByRole( 'spinbutton' ), { target: { value: '2' } } );

		expect( jest.mocked( updateElementSettings ) ).toHaveBeenCalledWith( {
			id: element.id,
			props: {
				[ slidesBind ]: {
					$$type: 'responsive',
					value: {
						desktop: { $$type: 'number', value: 3 },
						tablet: { $$type: 'number', value: 2 },
					},
				},
			},
			withHistory: false,
		} );
	} );

	it( 'shows the inherited desktop value as a placeholder on tablet', () => {
		jest.mocked( useActiveBreakpoint ).mockReturnValue( 'tablet' );

		const element = mockElement();
		const elementType = createMockElementType( {
			propsSchema: {
				[ slidesBind ]: responsivePropType,
			},
		} );
		const settings = {
			[ slidesBind ]: {
				$$type: 'responsive',
				value: {
					desktop: { $$type: 'number', value: 3 },
				},
			},
		};

		renderWithTheme(
			<ElementProvider element={ element } elementType={ elementType } settings={ settings }>
				<SettingsField bind={ slidesBind } propDisplayName={ __( 'Slides Per View', 'elementor' ) }>
					<MockNumberControl />
				</SettingsField>
			</ElementProvider>
		);

		expect( screen.getByRole( 'spinbutton' ) ).toHaveAttribute( 'placeholder', '3' );
	} );

	it( 'does not wrap a non-responsive prop with breakpoint binding', () => {
		const element = mockElement();
		const elementType = createMockElementType( {
			propsSchema: {
				[ bind ]: createMockPropType( { kind: 'plain' } ),
			},
		} );

		renderWithTheme(
			<ElementProvider
				element={ element }
				elementType={ elementType }
				settings={ { [ bind ]: { $$type: 'string', value: 'Hello, World!' } } }
			>
				<SettingsField bind={ bind } propDisplayName={ __( 'Test Prop', 'elementor' ) }>
					<MockControl />
				</SettingsField>
			</ElementProvider>
		);

		expect( screen.getByRole( 'textbox', { name: bind } ) ).toHaveValue( 'Hello, World!' );
		expect( jest.mocked( useActiveBreakpoint ) ).not.toHaveBeenCalled();
	} );
} );

describe( 'Test <SettingsField /> isDisabled logic propagating correctly', () => {
	it.each( dependencyTestCases )( '$desc', ( { dependencies, values, enabled } ) => {
		// Arrange.
		setup( { dependencies, values } );

		const input = screen.getByRole( 'textbox', { name: bind } );

		// Assert.
		if ( enabled ) {
			expect( input ).toBeEnabled();
		} else {
			expect( input ).toBeDisabled();
		}
	} );
} );

describe( 'ConditionalContent with shouldHide effect', () => {
	const wrap = ( val: string ) => ( { $$type: 'string' as const, value: val } );

	beforeEach( () => {
		jest.clearAllMocks();
	} );

	it( 'should hide email fields when email is not in actions-after-submit', () => {
		// Arrange
		const propsSchema = {
			'actions-after-submit': createMockPropType( {
				kind: 'array',
				item_prop_type: createMockPropType( { kind: 'plain' } ),
			} ),
			email: createMockPropType( {
				kind: 'object',
				dependencies: {
					relation: 'or',
					terms: [
						{
							operator: 'contains',
							path: [ 'actions-after-submit' ],
							value: 'email',
							effect: 'hide',
						},
					],
				},
				shape: {
					to: createMockPropType( { kind: 'plain' } ),
					from: createMockPropType( { kind: 'plain' } ),
					subject: createMockPropType( { kind: 'plain' } ),
				},
			} ),
		};

		const elementType = createMockElementType( { propsSchema } );
		const element = mockElement();

		// Act
		renderWithTheme(
			<ElementProvider
				element={ element }
				elementType={ elementType }
				settings={ {
					'actions-after-submit': {
						$$type: 'array',
						value: [ wrap( 'collect-submissions' ) ],
					},
				} }
			>
				<SettingsField bind="email" propDisplayName={ __( 'Email', 'elementor' ) }>
					<div>Email Control Content</div>
				</SettingsField>
			</ElementProvider>
		);

		// Assert
		expect( screen.queryByText( 'Email Control Content' ) ).not.toBeInTheDocument();
	} );

	it( 'should show email fields when email is in actions-after-submit', () => {
		// Arrange
		const propsSchema = {
			'actions-after-submit': createMockPropType( {
				kind: 'array',
				item_prop_type: createMockPropType( { kind: 'plain' } ),
			} ),
			email: createMockPropType( {
				kind: 'object',
				dependencies: {
					relation: 'or',
					terms: [
						{
							operator: 'contains',
							path: [ 'actions-after-submit' ],
							value: 'email',
							effect: 'hide',
						},
					],
				},
				shape: {
					to: createMockPropType( { kind: 'plain' } ),
					from: createMockPropType( { kind: 'plain' } ),
					subject: createMockPropType( { kind: 'plain' } ),
				},
			} ),
		};

		const elementType = createMockElementType( { propsSchema } );
		const element = mockElement();

		// Act
		renderWithTheme(
			<ElementProvider
				element={ element }
				elementType={ elementType }
				settings={ {
					'actions-after-submit': {
						$$type: 'array',
						value: [ wrap( 'collect-submissions' ), wrap( 'email' ) ],
					},
				} }
			>
				<SettingsField bind="email" propDisplayName={ __( 'Email', 'elementor' ) }>
					<div>Email Control Content</div>
				</SettingsField>
			</ElementProvider>
		);

		// Assert
		expect( screen.getByText( 'Email Control Content' ) ).toBeInTheDocument();
	} );

	it( 'should hide email fields when dependency is not met', () => {
		// Arrange
		const propsSchema = {
			'actions-after-submit': createMockPropType( {
				kind: 'array',
				item_prop_type: createMockPropType( { kind: 'plain' } ),
			} ),
			email: createMockPropType( {
				kind: 'object',
				dependencies: {
					relation: 'or',
					terms: [
						{
							operator: 'contains',
							path: [ 'actions-after-submit' ],
							value: 'email',
							effect: 'hide',
						},
					],
				},
				shape: {
					to: createMockPropType( { kind: 'plain' } ),
				},
			} ),
		};

		const elementType = createMockElementType( { propsSchema } );
		const element = mockElement();

		// Act
		renderWithTheme(
			<ElementProvider
				element={ element }
				elementType={ elementType }
				settings={ {
					'actions-after-submit': {
						$$type: 'array',
						value: [ wrap( 'webhook' ) ],
					},
				} }
			>
				<SettingsField bind="email" propDisplayName={ __( 'Email', 'elementor' ) }>
					<div>Email Control Content</div>
				</SettingsField>
			</ElementProvider>
		);

		// Assert
		expect( screen.queryByText( 'Email Control Content' ) ).not.toBeInTheDocument();
	} );

	it( 'should show email fields when adding email chip to actions-after-submit', () => {
		// Arrange
		const propsSchema = {
			'actions-after-submit': createMockPropType( {
				kind: 'array',
				item_prop_type: createMockPropType( { kind: 'plain' } ),
			} ),
			email: createMockPropType( {
				kind: 'object',
				dependencies: {
					relation: 'or',
					terms: [
						{
							operator: 'contains',
							path: [ 'actions-after-submit' ],
							value: 'email',
							effect: 'hide',
						},
					],
				},
				shape: {
					to: createMockPropType( { kind: 'plain' } ),
					from: createMockPropType( { kind: 'plain' } ),
					subject: createMockPropType( { kind: 'plain' } ),
				},
			} ),
		};

		const elementType = createMockElementType( { propsSchema } );
		const element = mockElement();

		const initialSettings = {
			'actions-after-submit': {
				$$type: 'array',
				value: [ wrap( 'collect-submissions' ) ],
			},
		};

		const { rerender } = renderWithTheme(
			<ElementProvider element={ element } elementType={ elementType } settings={ initialSettings }>
				<SettingsField bind="email" propDisplayName={ __( 'Email', 'elementor' ) }>
					<div>Email Control Content</div>
				</SettingsField>
			</ElementProvider>
		);

		expect( screen.queryByText( 'Email Control Content' ) ).not.toBeInTheDocument();

		// Act
		const updatedSettings = {
			'actions-after-submit': {
				$$type: 'array',
				value: [ wrap( 'collect-submissions' ), wrap( 'email' ) ],
			},
		};

		rerender(
			<ElementProvider element={ element } elementType={ elementType } settings={ updatedSettings }>
				<SettingsField bind="email" propDisplayName={ __( 'Email', 'elementor' ) }>
					<div>Email Control Content</div>
				</SettingsField>
			</ElementProvider>
		);

		// Assert
		expect( screen.getByText( 'Email Control Content' ) ).toBeInTheDocument();
	} );
} );

describe( 'SettingsField dependency logic', () => {
	const historyMock = mockHistoryManager();

	beforeEach( () => {
		historyMock.beforeEach();
	} );

	afterEach( () => {
		historyMock.afterEach();
		jest.clearAllMocks();
	} );

	describe( 'Dependency extraction', () => {
		it( 'should extract direct dependencies correctly', () => {
			// Arrange.
			const dependenciesPerTargetMapping = {
				'control-a': [ 'control-b', 'control-c' ],
				'control-b': [ 'control-d' ],
				'control-c': [],
				'control-d': [],
			};

			const propsSchema = {
				'control-a': createMockPropType( { kind: 'plain' } ),
				'control-b': createMockPropType( { kind: 'plain' } ),
				'control-c': createMockPropType( { kind: 'plain' } ),
				'control-d': createMockPropType( { kind: 'plain' } ),
			};

			const elementType = createMockElementType( { propsSchema, dependenciesPerTargetMapping } );
			const element = mockElement();

			const elementSettings = {
				'control-a': { $$type: 'string', value: 'value-a' },
				'control-b': { $$type: 'string', value: 'value-b' },
				'control-c': { $$type: 'string', value: 'value-c' },
				'control-d': { $$type: 'string', value: 'value-d' },
			};

			jest.mocked( getElementSettings ).mockReturnValue( elementSettings );

			// Act.
			renderWithTheme(
				<ElementProvider element={ element } elementType={ elementType } settings={ elementSettings }>
					<SettingsField bind="control-a" propDisplayName={ __( 'Control A', 'elementor' ) }>
						<MockControl bind="control-a" />
					</SettingsField>
				</ElementProvider>
			);

			const input = screen.getByRole( 'textbox', { name: 'control-a' } );

			fireEvent.change( input, { target: { value: 'new-value' } } );

			// Assert.
			expect( jest.mocked( updateElementSettings ) ).toHaveBeenCalledWith( {
				id: element.id,
				props: {
					'control-a': { $$type: 'string', value: 'new-value' },
				},
				withHistory: false,
			} );
		} );

		it( 'should extract nested object dependencies correctly', () => {
			// Arrange.
			const propsSchema = {
				'parent-control': createMockPropType( {
					kind: 'object',
					shape: {
						child1: createMockPropType( { kind: 'plain' } ),
						child2: createMockPropType( { kind: 'plain' } ),
					},
				} ),
				'dependent-control': createMockPropType( { kind: 'plain' } ),
			};

			const dependenciesPerTargetMapping = {
				'parent-control': [ 'dependent-control' ],
				'parent-control.child1': [ 'dependent-control' ],
				'parent-control.child2': [],
			};

			const elementType = createMockElementType( { propsSchema, dependenciesPerTargetMapping } );
			const element = mockElement();
			const elementSettings = {
				'parent-control': {
					$$type: 'object',
					value: {
						child1: { $$type: 'string', value: 'child1-value' },
						child2: { $$type: 'string', value: 'child2-value' },
					},
				},
				'dependent-control': { $$type: 'string', value: 'dependent-value' },
			};

			jest.mocked( getElementSettings ).mockReturnValue( elementSettings );

			// Act.
			renderWithTheme(
				<ElementProvider element={ element } elementType={ elementType } settings={ elementSettings }>
					<SettingsField bind="parent-control" propDisplayName={ __( 'Parent Control', 'elementor' ) }>
						<MockControl bind="parent-control" />
					</SettingsField>
				</ElementProvider>
			);

			const input = screen.getByRole( 'textbox', { name: 'parent-control' } );

			fireEvent.change( input, { target: { value: 'new-parent-value' } } );

			// Assert.
			expect( jest.mocked( updateElementSettings ) ).toHaveBeenCalledWith( {
				id: element.id,
				props: {
					'parent-control': { $$type: 'string', value: 'new-parent-value' },
				},
				withHistory: false,
			} );
		} );
	} );

	describe( 'Dependent value updates', () => {
		it( 'should update dependent control values when dependency condition is met', () => {
			// Arrange.
			const propsSchema = {
				'source-control': createMockPropType( {
					kind: 'union',
					prop_types: {
						string: createMockPropType( { kind: 'plain' } ),
					},
				} ),
				'dependent-control': createMockPropType( {
					kind: 'union',
					dependencies: {
						relation: 'or',
						terms: [ { path: [ 'source-control' ], operator: 'ne', value: 'disable-trigger' } ],
					},
				} ),
			};

			const dependenciesPerTargetMapping = {
				'source-control': [ 'dependent-control' ],
			};

			const elementType = createMockElementType( { propsSchema, dependenciesPerTargetMapping } );
			const element = mockElement();
			const elementSettings = {
				'source-control': { $$type: 'string', value: 'initial-value' },
				'dependent-control': { $$type: 'string', value: 'dependent-value' },
			};

			jest.mocked( getElementSettings ).mockReturnValue( elementSettings );

			// Act.
			renderWithTheme(
				<ElementProvider element={ element } elementType={ elementType } settings={ elementSettings }>
					<SettingsField bind="source-control" propDisplayName={ __( 'Source Control', 'elementor' ) }>
						<MockControl bind="source-control" />
					</SettingsField>
				</ElementProvider>
			);

			const input = screen.getByRole( 'textbox', { name: 'source-control' } );

			fireEvent.change( input, { target: { value: 'disable-trigger' } } );

			// Assert.
			expect( jest.mocked( updateElementSettings ) ).toHaveBeenCalledWith( {
				id: element.id,
				props: {
					'dependent-control': null,
					'source-control': { $$type: 'string', value: 'disable-trigger' },
				},
				withHistory: false,
			} );
		} );

		it( 'should not update dependent control values when dependency condition is not met', () => {
			// Arrange.
			const propsSchema = {
				'source-control': createMockPropType( { kind: 'plain' } ),
				'dependent-control': createMockPropType( {
					kind: 'plain',
					dependencies: {
						relation: 'or',
						terms: [ { path: [ 'source-control' ], operator: 'ne', value: 'disable-trigger' } ],
					},
				} ),
			};

			const dependenciesPerTargetMapping = {
				'source-control': [ 'dependent-control' ],
			};

			const elementType = createMockElementType( { propsSchema, dependenciesPerTargetMapping } );
			const element = mockElement();
			const elementSettings = {
				'source-control': { $$type: 'string', value: 'initial-value' },
				'dependent-control': { $$type: 'string', value: 'dependent-value' },
			};

			jest.mocked( getElementSettings ).mockReturnValue( elementSettings );

			// Act.
			renderWithTheme(
				<ElementProvider element={ element } elementType={ elementType } settings={ elementSettings }>
					<SettingsField bind="source-control" propDisplayName={ __( 'Source Control', 'elementor' ) }>
						<MockControl bind="source-control" />
					</SettingsField>
				</ElementProvider>
			);

			const input = screen.getByRole( 'textbox', { name: 'source-control' } );

			fireEvent.change( input, { target: { value: 'other-value' } } );

			// Assert.
			expect( jest.mocked( updateElementSettings ) ).toHaveBeenCalledWith( {
				id: element.id,
				props: {
					'source-control': { $$type: 'string', value: 'other-value' },
				},
				withHistory: false,
			} );
		} );

		it( 'should handle nested object dependent value updates', () => {
			// Arrange.
			const propsSchema = {
				'source-control': createMockPropType( { kind: 'plain' } ),
				'nested-object': createMockPropType( {
					kind: 'object',
					shape: {
						child: createMockPropType( {
							kind: 'plain',
							dependencies: {
								relation: 'or',
								terms: [ { path: [ 'source-control' ], operator: 'ne', value: 'disable-trigger' } ],
							},
						} ),
						sibling: createMockPropType( {
							kind: 'plain',
						} ),
					},
				} ),
			};

			const dependenciesPerTargetMapping = {
				'source-control': [ 'nested-object.child' ],
			};

			const elementType = createMockElementType( { propsSchema, dependenciesPerTargetMapping } );
			const element = mockElement();

			const elementSettings = {
				'source-control': { $$type: 'string', value: 'initial-value' },
				'nested-object': {
					$$type: 'object',
					value: {
						child: { $$type: 'string', value: 'child-value' },
						sibling: { $$type: 'string', value: 'sibling-value' },
					},
				},
			};

			// Act.
			renderWithTheme(
				<ElementProvider element={ element } elementType={ elementType } settings={ elementSettings }>
					<SettingsField bind="source-control" propDisplayName={ __( 'Source Control', 'elementor' ) }>
						<MockControl bind="source-control" />
					</SettingsField>
				</ElementProvider>
			);

			const input = screen.getByRole( 'textbox', { name: 'source-control' } );

			fireEvent.change( input, { target: { value: 'disable-trigger' } } );

			// Assert.
			expect( jest.mocked( updateElementSettings ) ).toHaveBeenCalledWith( {
				id: element.id,
				props: {
					'nested-object': {
						$$type: 'object',
						value: {
							child: null,
							sibling: {
								$$type: 'string',
								value: 'sibling-value',
							},
						},
					},
					'source-control': {
						$$type: 'string',
						value: 'disable-trigger',
					},
				},
				withHistory: false,
			} );
		} );

		it( 'should handle nested union dependent value updates', () => {
			// Arrange.
			const propsSchema = {
				'source-control': createMockPropType( {
					kind: 'plain',
				} ),
				'mid-control': createMockPropType( {
					kind: 'plain',
					dependencies: {
						relation: 'or',
						terms: [
							{
								path: [ 'source-control' ],
								operator: 'eq',
								value: 'initial-value-1',
							},
						],
					},
				} ),
				'nested-union': createMockPropType( {
					kind: 'union',
					prop_types: {
						string: createMockPropType( {
							kind: 'plain',
						} ),
						object: createMockPropType( {
							kind: 'object',
							shape: {
								number: createMockPropType( {
									kind: 'plain',
									dependencies: {
										relation: 'or',
										terms: [
											{
												path: [ 'mid-control' ],
												operator: 'exists',
												value: null,
											},
										],
									},
								} ),
							},
						} ),
					},
				} ),
			};

			const dependenciesPerTargetMapping = {
				'source-control': [ 'mid-control' ],
				'mid-control': [ 'nested-union.number' ],
			};

			const elementType = createMockElementType( { propsSchema, dependenciesPerTargetMapping } );
			const element = mockElement();

			const elementSettings = {
				'source-control': {
					$$type: 'string',
					value: 'initial-value-1',
				},
				'mid-control': {
					$$type: 'string',
					value: 'initial-value-2',
				},
				'nested-union': {
					$$type: 'object',
					value: {
						number: { $$type: 'number', value: 1 },
					},
				},
			};

			// Act.
			renderWithTheme(
				<ElementProvider element={ element } elementType={ elementType } settings={ elementSettings }>
					<SettingsField bind="source-control" propDisplayName={ __( 'Source Control', 'elementor' ) }>
						<MockControl bind="source-control" />
					</SettingsField>
				</ElementProvider>
			);

			const input = screen.getByRole( 'textbox', { name: 'source-control' } );

			fireEvent.change( input, { target: { value: 'value-1' } } );

			// Assert.
			expect( jest.mocked( updateElementSettings ) ).toHaveBeenCalledWith( {
				id: element.id,
				props: {
					'source-control': {
						$$type: 'string',
						value: 'value-1',
					},
					'mid-control': null,
					'nested-union': {
						$$type: 'object',
						value: {
							number: null,
						},
					},
				},
				withHistory: false,
			} );
		} );

		it( 'should handle multiple dependent controls correctly', () => {
			// Arrange.
			const propsSchema = {
				'source-control': createMockPropType( { kind: 'plain' } ),
				'dependent-1': createMockPropType( {
					kind: 'plain',
					dependencies: {
						relation: 'or',
						terms: [ { path: [ 'source-control' ], operator: 'ne', value: 'disable-trigger' } ],
					},
				} ),
				'dependent-2': createMockPropType( {
					kind: 'plain',
					dependencies: {
						relation: 'or',
						terms: [ { path: [ 'source-control' ], operator: 'ne', value: 'disable-trigger' } ],
					},
				} ),
			};

			const dependenciesPerTargetMapping = {
				'source-control': [ 'dependent-1', 'dependent-2' ],
			};

			const elementType = createMockElementType( { propsSchema, dependenciesPerTargetMapping } );
			const element = mockElement();

			const elementSettings = {
				'source-control': { $$type: 'string', value: 'initial-value' },
				'dependent-1': { $$type: 'string', value: 'value-1' },
				'dependent-2': { $$type: 'string', value: 'value-2' },
			};

			// Act.
			renderWithTheme(
				<ElementProvider element={ element } elementType={ elementType } settings={ elementSettings }>
					<SettingsField bind="source-control" propDisplayName={ __( 'Source Control', 'elementor' ) }>
						<MockControl bind="source-control" />
					</SettingsField>
				</ElementProvider>
			);

			const input = screen.getByRole( 'textbox', { name: 'source-control' } );
			fireEvent.change( input, { target: { value: 'disable-trigger' } } );

			// Assert.
			expect( jest.mocked( updateElementSettings ) ).toHaveBeenCalledWith( {
				id: element.id,
				props: {
					'source-control': {
						$$type: 'string',
						value: 'disable-trigger',
					},
					'dependent-1': null,
					'dependent-2': null,
				},
				withHistory: false,
			} );
		} );
	} );

	describe( 'Integration tests', () => {
		it( 'should handle complex dependency chains correctly', () => {
			// Arrange.
			const propsSchema = {
				'control-a': createMockPropType( { kind: 'plain' } ),
				'control-b': createMockPropType( {
					kind: 'plain',
					dependencies: {
						relation: 'or',
						terms: [ { path: [ 'control-a' ], operator: 'ne', value: 'trigger-b' } ],
					},
				} ),
				'control-c': createMockPropType( {
					kind: 'plain',
					dependencies: {
						relation: 'or',
						terms: [ { path: [ 'control-b' ], operator: 'ne', value: 'trigger-c' } ],
					},
				} ),
			};

			const dependenciesPerTargetMapping = {
				'control-a': [ 'control-b' ],
				'control-b': [ 'control-c' ],
			};

			const elementType = createMockElementType( { propsSchema, dependenciesPerTargetMapping } );
			const element = mockElement();

			const elementSettings = {
				'control-a': { $$type: 'string', value: 'initial-a' },
				'control-b': { $$type: 'string', value: 'initial-b' },
				'control-c': { $$type: 'string', value: 'initial-c' },
			};

			// Act.
			renderWithTheme(
				<ElementProvider element={ element } elementType={ elementType } settings={ elementSettings }>
					<SettingsField bind="control-a" propDisplayName={ __( 'Control A', 'elementor' ) }>
						<MockControl bind="control-a" />
					</SettingsField>
				</ElementProvider>
			);

			const input = screen.getByRole( 'textbox', { name: 'control-a' } );
			fireEvent.change( input, { target: { value: 'trigger-b' } } );

			// Assert.
			expect( jest.mocked( updateElementSettings ) ).toHaveBeenCalledWith( {
				id: element.id,
				props: {
					'control-a': { $$type: 'string', value: 'trigger-b' },
					'control-b': null,
				},
				withHistory: false,
			} );
		} );

		it( 'should preserve existing values when dependencies are not triggered', () => {
			// Arrange.
			const propsSchema = {
				'source-control': createMockPropType( { kind: 'plain' } ),
				'dependent-control': createMockPropType( {
					kind: 'plain',
					dependencies: {
						relation: 'or',
						terms: [ { path: [ 'source-control' ], operator: 'ne', value: 'disable-trigger' } ],
					},
				} ),
			};

			const dependenciesPerTargetMapping = {
				'source-control': [ 'dependent-control' ],
			};

			const elementType = createMockElementType( { propsSchema, dependenciesPerTargetMapping } );
			const element = mockElement();

			const initialDependentValue = { $$type: 'string', value: 'preserved-value' };
			const elementSettings = {
				'source-control': { $$type: 'string', value: 'initial-value' },
				'dependent-control': initialDependentValue,
			};
			jest.mocked( getElementSettings ).mockReturnValue( elementSettings );

			// Act.
			renderWithTheme(
				<ElementProvider element={ element } elementType={ elementType } settings={ elementSettings }>
					<SettingsField bind="source-control" propDisplayName={ __( 'Source Control', 'elementor' ) }>
						<MockControl bind="source-control" />
					</SettingsField>
				</ElementProvider>
			);

			const input = screen.getByRole( 'textbox', { name: 'source-control' } );
			fireEvent.change( input, { target: { value: 'other-value' } } );

			// Assert.
			expect( jest.mocked( updateElementSettings ) ).toHaveBeenCalledWith( {
				id: element.id,
				props: {
					'source-control': { $$type: 'string', value: 'other-value' },
				},
				withHistory: false,
			} );
		} );
	} );
} );

const MockControl = ( { bind: controlBind = bind }: { bind?: string } = {} ) => {
	const { value, setValue, disabled } = useBoundProp( stringPropTypeUtil );

	const handleChange = ( event: React.ChangeEvent< HTMLInputElement > ) => {
		setValue( event.target.value );
	};

	return (
		<input
			type="text"
			aria-label={ controlBind }
			value={ value ?? '' }
			onChange={ handleChange }
			disabled={ disabled }
		/>
	);
};

const MockNumberControl = () => {
	const { value, setValue, placeholder, disabled } = useBoundProp( numberPropTypeUtil );

	return (
		<input
			type="number"
			value={ value ?? '' }
			placeholder={ placeholder === null || placeholder === undefined ? '' : String( placeholder ) }
			onChange={ ( event ) => setValue( Number( event.target.value ) ) }
			disabled={ disabled }
		/>
	);
};

function setup( {
	dependencies,
	values,
	schemaOverrides = {},
}: {
	dependencies: Dependency;
	values: Record< string, PropValue >;
	schemaOverrides?: Record< string, Partial< PropType > >;
} ) {
	const propsSchema = {
		[ bind ]: {
			kind: 'plain',
			key: bind,
			settings: {},
			meta: {},
			dependencies,
			...schemaOverrides[ bind ],
		},
		[ otherBind ]: {
			kind: 'plain',
			key: otherBind,
			settings: {},
			meta: {},
			...schemaOverrides[ otherBind ],
		},
		[ arrBind ]: {
			kind: 'array',
			key: arrBind,
			settings: {},
			meta: {},
			item_prop_type: {
				kind: 'plain',
				key: 'item',
				settings: {},
				meta: {},
			},
			...schemaOverrides[ arrBind ],
		},
		[ objBind ]: {
			kind: 'object',
			key: objBind,
			settings: {},
			meta: {},
			shape: {
				a: {
					kind: 'plain',
					key: 'a',
					settings: {},
					meta: {},
				},
			},
			...schemaOverrides[ objBind ],
		},
		[ boolBind ]: {
			kind: 'boolean',
			key: boolBind,
			settings: {},
			meta: {},
			...schemaOverrides[ boolBind ],
		},
		[ boolBindWithDefaultTrue ]: {
			kind: 'boolean',
			key: boolBindWithDefaultTrue,
			default: {
				$$type: 'boolean',
				value: true,
			},
			settings: {},
			meta: {},
			...schemaOverrides[ boolBindWithDefaultTrue ],
		},
	} as PropsSchema;

	const elementType = createMockElementType( { propsSchema } );
	const element = mockElement();

	const props = {
		value: Object.fromEntries( Object.entries( values ).map( ( [ k, v ] ) => [ k, v ] ) ),
		setValue: jest.fn(),
		bind,
		propType: propsSchema[ bind ],
		isDisabled: undefined,
	};

	return renderControl(
		<ElementProvider
			element={ element }
			elementType={ elementType }
			settings={ values as Record< string, AnyTransformable | null > }
		>
			<SettingsField bind={ bind } propDisplayName={ __( 'Text', 'elementor' ) }>
				<MockControl />
			</SettingsField>
		</ElementProvider>,
		props
	);
}
