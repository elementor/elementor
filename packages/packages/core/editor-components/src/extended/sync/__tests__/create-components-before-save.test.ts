import { updateElementSettings, type V1ElementData } from '@elementor/editor-elements';
import { __createStore, __dispatch, __getState as getState, __registerSlice } from '@elementor/store';

import { apiClient } from '../../../api';
import { componentsSelectors } from '../../../store/selectors';
import { slice } from '../../../store/store';
import { createComponentsBeforeSave } from '../../sync/create-components-before-save';

jest.mock( '@elementor/editor-elements' );
jest.mock( '../../../api', () => ( {
	apiClient: { create: jest.fn() },
} ) );

const mockUpdateElementSettings = jest.mocked( updateElementSettings );
const mockCreateComponents = jest.mocked( apiClient.create );

const COMPONENT_1_UID = 'component-1763032631845-jlu78sd';
const COMPONENT_2_UID = 'component-1763032631846-jlu78sdz';

describe( 'createComponentsBeforeSave', () => {
	beforeEach( () => {
		jest.clearAllMocks();
		__registerSlice( slice );
		__createStore();
	} );

	const setupUnpublishedComponents = () => {
		__dispatch(
			slice.actions.addUnpublished( {
				uid: COMPONENT_1_UID,
				name: 'Test Component 1',
				elements: mockComponent1Content,
			} )
		);
		__dispatch(
			slice.actions.addUnpublished( {
				uid: COMPONENT_2_UID,
				name: 'Test Component 2',
				elements: mockComponent2Content,
			} )
		);

		mockCreateComponents.mockImplementation( ( payload ) => {
			const map = new Map< string, number >( [
				[ COMPONENT_1_UID, 1111 ],
				[ COMPONENT_2_UID, 3333 ],
			] );

			return Promise.resolve(
				payload.items.reduce< Record< string, number > >( ( acc, item ) => {
					if ( map.has( item.uid ) ) {
						acc[ item.uid ] = map.get( item.uid ) as number;
					}

					return acc;
				}, {} )
			);
		} );
	};

	describe( 'No Unpublished Components', () => {
		it( 'should not update any element settings or make API calls', async () => {
			// Act
			await createComponentsBeforeSave( { elements: [], status: 'draft' } );

			// Assert
			expect( mockCreateComponents ).not.toHaveBeenCalled();
			expect( mockUpdateElementSettings ).not.toHaveBeenCalled();
		} );
	} );

	describe( 'Component Publishing', () => {
		beforeEach( () => {
			setupUnpublishedComponents();
		} );

		it( 'should send create requests for unpublished components', async () => {
			// Act
			await createComponentsBeforeSave( { elements: [], status: 'publish' } );

			// Assert
			expect( mockCreateComponents ).toHaveBeenCalledTimes( 1 );
			expect( mockCreateComponents ).toHaveBeenCalledWith( {
				status: 'publish',
				items: [
					{
						uid: COMPONENT_2_UID,
						title: 'Test Component 2',
						elements: mockComponent2Content,
					},
					{
						uid: COMPONENT_1_UID,
						title: 'Test Component 1',
						elements: mockComponent1Content,
					},
				],
			} );
		} );

		it( 'should throw error when component update fails', async () => {
			// Arrange
			mockCreateComponents.mockRejectedValue( new Error( 'API Error' ) );

			// Act & Assert
			await expect( createComponentsBeforeSave( { elements: [], status: 'draft' } ) ).rejects.toThrow(
				'Failed to publish components'
			);
		} );

		it( 'should remove unpublished components from store when API call fails', async () => {
			// Arrange
			mockCreateComponents.mockRejectedValue( new Error( 'API Error' ) );

			// Assert - unpublished components exist before
			expect( componentsSelectors.getUnpublishedComponents() ).toHaveLength( 2 );

			// Act
			await expect( createComponentsBeforeSave( { elements: [], status: 'draft' } ) ).rejects.toThrow();

			// Assert - unpublished components removed after failure
			expect( componentsSelectors.getUnpublishedComponents() ).toEqual( [] );
		} );
	} );

	describe( 'Component Instance Updates - Replacing temporary IDs with actual IDs', () => {
		beforeEach( () => {
			setupUnpublishedComponents();
		} );

		it( 'should replace temporary component IDs with actual IDs from server response', async () => {
			// Act
			await createComponentsBeforeSave( { elements: mockPageElements, status: 'draft' } );

			// Assert
			expect( mockUpdateElementSettings ).toHaveBeenCalledTimes( 2 );
			expect( mockUpdateElementSettings ).toHaveBeenCalledWith( {
				id: 'element-1_component-with-temp-id',
				props: {
					component_instance: {
						$$type: 'component-instance',
						value: {
							component_id: { $$type: 'number', value: 1111 },
						},
					},
				},
				withHistory: false,
			} );
			expect( mockUpdateElementSettings ).toHaveBeenCalledWith( {
				id: 'element-3_component-with-temp-id',
				props: {
					component_instance: {
						$$type: 'component-instance',
						value: {
							component_id: { $$type: 'number', value: 3333 },
						},
					},
				},
				withHistory: false,
			} );
		} );

		it( 'should not change component instances that already have actual IDs', async () => {
			// Act
			await createComponentsBeforeSave( { elements: mockPageElements, status: 'draft' } );

			// Assert
			expect( mockUpdateElementSettings ).not.toHaveBeenCalledWith(
				expect.objectContaining( { id: 'element-5_component-with-actual-id' } )
			);
		} );

		it( 'should skip non-component elements', async () => {
			// Act
			await createComponentsBeforeSave( { elements: mockPageElements, status: 'draft' } );

			// Assert
			expect( mockUpdateElementSettings ).not.toHaveBeenCalledWith(
				expect.objectContaining( { id: 'element-2_not-a-component' } )
			);
			expect( mockUpdateElementSettings ).not.toHaveBeenCalledWith(
				expect.objectContaining( { id: 'element-4_not-a-component' } )
			);
		} );

		it( 'should handle empty elements array', async () => {
			// Act
			await createComponentsBeforeSave( { elements: [], status: 'draft' } );

			// Assert
			expect( mockUpdateElementSettings ).not.toHaveBeenCalled();
		} );
	} );

	describe( 'Handle store state', () => {
		beforeEach( () => {
			setupUnpublishedComponents();
		} );

		it( 'should add newly published components to the main component store', async () => {
			// Arrange
			const publishedComponentUid = 'component-1763032631849-jlu78sd';
			__dispatch(
				slice.actions.add( {
					id: 4444,
					name: 'Published Component',
					uid: publishedComponentUid,
				} )
			);

			// Act
			await createComponentsBeforeSave( { elements: [], status: 'draft' } );

			// Assert
			const components = getState().components.data;
			expect( components ).toEqual( [
				{ id: 3333, name: 'Test Component 2', uid: COMPONENT_2_UID, overridableProps: undefined },
				{ id: 1111, name: 'Test Component 1', uid: COMPONENT_1_UID, overridableProps: undefined },
				{ id: 4444, name: 'Published Component', uid: publishedComponentUid, overridableProps: undefined },
			] );
		} );

		it( 'should clear all unpublished components from store after successful save', async () => {
			// Assert
			expect( componentsSelectors.getUnpublishedComponents() ).toEqual( [
				{ uid: COMPONENT_2_UID, name: 'Test Component 2', elements: mockComponent2Content },
				{ uid: COMPONENT_1_UID, name: 'Test Component 1', elements: mockComponent1Content },
			] );

			// Act
			await createComponentsBeforeSave( { elements: [], status: 'draft' } );

			// Assert
			expect( componentsSelectors.getUnpublishedComponents() ).toEqual( [] );
		} );
	} );
} );

const mockComponent1Content: V1ElementData[] = [
	{
		id: 'element-1_component-1',
		elType: 'widget',
		widgetType: 'button',
		settings: {
			text: {
				$$type: 'string',
				value: 'Click Me!',
			},
		},
	},
];

const mockComponent2Content: V1ElementData[] = [
	{
		id: 'element-2_component-2',
		elType: 'widget',
		widgetType: 'heading',
		settings: {
			title: {
				$$type: 'string',
				value: 'This is a heading',
			},
		},
	},
];

const mockPageElements: V1ElementData[] = [
	{
		id: 'element-1_component-with-temp-id',
		elType: 'widget',
		widgetType: 'e-component',
		settings: {
			component_instance: {
				$$type: 'component-instance',
				value: {
					component_id: { $$type: 'number', value: COMPONENT_1_UID },
				},
			},
		},
	},
	{
		id: 'element-2_not-a-component',
		elType: 'container',
		elements: [
			{
				id: 'element-3_component-with-temp-id',
				elType: 'widget',
				widgetType: 'e-component',
				settings: {
					component_instance: {
						$$type: 'component-instance',
						value: {
							component_id: { $$type: 'number', value: COMPONENT_2_UID },
						},
					},
				},
			},
			{
				id: 'element-4_not-a-component',
				elType: 'widget',
				widgetType: 'e-button',
				settings: {
					text: {
						$$type: 'string',
						value: 'Click Me!',
					},
				},
			},
		],
	},
	{
		id: 'element-5_component-with-actual-id',
		elType: 'widget',
		widgetType: 'e-component',
		settings: {
			component_instance: {
				$$type: 'component-instance',
				value: {
					component_id: { $$type: 'number', value: 4444 },
				},
			},
		},
	},
];
