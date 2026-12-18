import * as React from 'react';
import { createMockElementType, createMockPropType, renderWithTheme } from 'test-utils';
import { type ControlComponent, useBoundProp } from '@elementor/editor-controls';
import { fireEvent, screen, waitFor } from '@testing-library/react';

import { mockElement } from '../../../__tests__/utils';
import { useElement } from '../../../contexts/element-context';
import { useLicenseConfig } from '../../../hooks/use-license-config';
import { usePersistDynamicValue } from '../../../hooks/use-persist-dynamic-value';
import { useDynamicTag } from '../../hooks/use-dynamic-tag';
import { usePropDynamicTags } from '../../hooks/use-prop-dynamic-tags';
import { type DynamicTag } from '../../types';
import { isDynamicTagSupported } from '../../utils';
import { DynamicSelectionControl } from '../dynamic-selection-control';

jest.mock( '@elementor/editor-controls' );
jest.mock( '../../hooks/use-dynamic-tag' );
jest.mock( '../../hooks/use-prop-dynamic-tags' );
jest.mock( '../../../hooks/use-persist-dynamic-value' );
jest.mock( '../../../hooks/use-license-config' );
jest.mock( '../../../contexts/element-context' );
jest.mock( '../../utils' );

describe( '<DynamicSelectionControl />', () => {
	beforeEach( () => {
		jest.mocked( useBoundProp ).mockReturnValue( {
			value: 'value',
			setValue: jest.fn(),
			bind: '',
			propType: createMockPropType( { kind: 'plain' } ),
			path: [],
			restoreValue: jest.fn(),
			resetValue: jest.fn(),
		} );

		jest.mocked( useDynamicTag ).mockReturnValue( {
			name: 'author-info',
			label: 'Author Info',
			categories: [],
			props_schema: {},
			group: 'author',
			atomic_controls: [],
		} );

		jest.mocked( usePersistDynamicValue ).mockReturnValue( [] as never );

		const element = mockElement();
		const elementType = createMockElementType();
		jest.mocked( useElement ).mockReturnValue( { element, elementType, settings: {} } );

		jest.mocked( isDynamicTagSupported ).mockReturnValue( true );

		jest.mocked( useLicenseConfig ).mockReturnValue( { expired: false } );
	} );

	afterEach( () => {
		jest.clearAllMocks();
		jest.resetAllMocks();
	} );

	it( 'should render the control label', () => {
		// Act.
		renderWithTheme( <DynamicSelectionControl /> );

		// Assert.
		expect( screen.getByText( 'Author Info' ) ).toBeInTheDocument();
	} );

	it( 'should open the selection popover when the control is clicked', async () => {
		// Arrange.
		const dynamicTag: DynamicTag = {
			name: 'author-info',
			categories: [ 'text' ],
			label: 'Author Info',
			group: 'author',
			props_schema: {},
			atomic_controls: [
				{
					type: 'section',
					value: {
						label: 'Advanced',
						items: [
							{
								type: 'control',
								value: {
									type: 'text',
									bind: 'before',
									props: {},
								},
							},
						],
					},
				},
			],
		};

		jest.mocked( useDynamicTag ).mockReturnValue( dynamicTag );

		jest.mocked( usePropDynamicTags ).mockReturnValue( [ dynamicTag ] );

		// Act.
		renderWithTheme( <DynamicSelectionControl /> );

		fireEvent.click( screen.getByRole( 'button' ) );

		// Assert.
		await waitFor( () => {
			expect( screen.getByText( 'Dynamic tags' ) ).toBeInTheDocument();
		} );
	} );

	it( 'should set the the prop value from saved history on remove', () => {
		// Arrange.
		const setValue = jest.fn();
		jest.mocked( useBoundProp ).mockReturnValue( {
			value: 'value',
			setValue,
			bind: '',
			propType: createMockPropType( { kind: 'plain' } ),
			path: [],
			restoreValue: jest.fn(),
			resetValue: jest.fn(),
		} );
		jest.mocked( usePersistDynamicValue ).mockReturnValue( [ 'My last title', jest.fn(), jest.fn() ] );

		// Act.
		renderWithTheme( <DynamicSelectionControl /> );

		const removeButton = screen.getByLabelText( 'Remove dynamic value' );
		fireEvent.click( removeButton );

		// Assert.
		expect( setValue ).toHaveBeenCalledWith( 'My last title' );
	} );

	it( 'should set null if there is no value saved in history on remove', () => {
		// Arrange.
		const setValue = jest.fn();
		jest.mocked( useBoundProp ).mockReturnValue( {
			value: 'value',
			setValue,
			bind: '',
			propType: createMockPropType( { kind: 'plain' } ),
			path: [],
			restoreValue: jest.fn(),
			resetValue: jest.fn(),
		} );
		jest.mocked( usePersistDynamicValue ).mockReturnValue( [ undefined, jest.fn(), jest.fn() ] );

		// Act.
		renderWithTheme( <DynamicSelectionControl /> );

		const removeButton = screen.getByLabelText( 'Remove dynamic value' );
		fireEvent.click( removeButton );

		// Assert.
		expect( setValue ).toHaveBeenCalledWith( null );
	} );

	it( 'should render replacement control when tag is not supported', async () => {
		// Arrange.
		jest.mocked( isDynamicTagSupported ).mockReturnValue( false );
		const Replacement = () => <></>;

		// Act.
		renderWithTheme( <DynamicSelectionControl OriginalControl={ Replacement as unknown as ControlComponent } /> );

		// Assert.
		expect( screen.queryByText( 'Author Info' ) ).not.toBeInTheDocument();
	} );

	it( 'should keep the settings button and popover visible while the popover is open', async () => {
		// Arrange.
		const dynamicTag: DynamicTag = {
			name: 'author-info',
			categories: [ 'text' ],
			label: 'Author Info',
			group: 'author',
			props_schema: {},
			atomic_controls: [
				{
					type: 'section',
					value: {
						label: 'Advanced',
						items: [ { type: 'control', value: { type: 'text', bind: 'before', props: {} } } ],
					},
				},
			],
		};

		jest.mocked( useDynamicTag ).mockReturnValue( dynamicTag );

		renderWithTheme( <DynamicSelectionControl /> );

		const settingsButton = screen.getByLabelText( 'Dynamic settings' );

		// Act.
		fireEvent.click( settingsButton );

		// Assert.
		// The tag's actions are hidden unless it is hovered or focused, e.g. while a select inside opens its menu.
		await waitFor( () => expect( screen.getAllByText( 'Author Info' ) ).toHaveLength( 2 ) );

		const [ , popoverTitle ] = screen.getAllByText( 'Author Info' );

		expect( popoverTitle ).toHaveStyle( { visibility: 'visible' } );
		expect( settingsButton ).toHaveStyle( { visibility: 'visible' } );
	} );

	describe( 'readonly mode', () => {
		beforeEach( () => {
			jest.mocked( useLicenseConfig ).mockReturnValue( { expired: true } );
		} );

		it( 'should hide settings button when readonly', () => {
			// Arrange.
			const dynamicTag: DynamicTag = {
				name: 'author-info',
				categories: [ 'text' ],
				label: 'Author Info',
				group: 'author',
				props_schema: {},
				atomic_controls: [
					{
						type: 'section',
						value: {
							label: 'Advanced',
							items: [
								{
									type: 'control',
									value: {
										type: 'text',
										bind: 'before',
										props: {},
									},
								},
							],
						},
					},
				],
			};

			jest.mocked( useDynamicTag ).mockReturnValue( dynamicTag );

			// Act.
			renderWithTheme( <DynamicSelectionControl /> );

			// Assert
			const settingsButton = screen.getByLabelText( 'Dynamic settings' );
			expect( settingsButton ).toBeDisabled();
		} );

		it( 'should still show remove button when readonly', () => {
			// Act.
			renderWithTheme( <DynamicSelectionControl /> );

			// Assert - button exists even if hidden by showActionsOnHover.
			expect( screen.getByLabelText( 'Remove dynamic value' ) ).toBeInTheDocument();
		} );

		it( 'should pass expired prop to DynamicSelection', async () => {
			// Arrange.
			const dynamicTag: DynamicTag = {
				name: 'author-info',
				categories: [ 'text' ],
				label: 'Author Info',
				group: 'author',
				props_schema: {},
				atomic_controls: [],
			};

			jest.mocked( useDynamicTag ).mockReturnValue( dynamicTag );
			jest.mocked( usePropDynamicTags ).mockReturnValue( [] );

			// Act.
			renderWithTheme( <DynamicSelectionControl /> );

			fireEvent.click( screen.getByRole( 'button' ) );

			// Assert
			await waitFor( () => {
				expect( screen.getByText( 'Streamline your workflow with dynamic tags' ) ).toBeInTheDocument();
			} );
		} );
	} );
} );
