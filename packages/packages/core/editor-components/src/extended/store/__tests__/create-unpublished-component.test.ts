import { getContainer, replaceElement, type V1ElementData } from '@elementor/editor-elements';
import { __privateRunCommand as runCommand } from '@elementor/editor-v1-adapters';

import { loadComponentsAssets } from '../../../store/actions/load-components-assets';
import { componentsActions } from '../../../store/dispatchers';
import { createUnpublishedComponent } from '../actions/create-unpublished-component';

jest.mock( '../../../store/actions/load-components-assets', () => ( {
	loadComponentsAssets: jest.fn(),
} ) );

jest.mock( '../../../store/dispatchers', () => ( {
	componentsActions: {
		addUnpublished: jest.fn(),
		addCreatedThisSession: jest.fn(),
		removeUnpublished: jest.fn(),
		removeCreatedThisSession: jest.fn(),
	},
} ) );

jest.mock( '@elementor/editor-elements', () => ( {
	replaceElement: jest.fn(),
	getContainer: jest.fn(),
} ) );

jest.mock( '@elementor/editor-v1-adapters', () => ( {
	...jest.requireActual( '@elementor/editor-v1-adapters' ),
	__privateRunCommand: jest.fn(),
} ) );

const ELEMENT_ID = 'el-1';
const COMPONENT_UID = 'component-uid-1';
const COMPONENT_NAME = 'My Component';
const INSTANCE_ID = 'instance-1';

const mockRunCommand = jest.mocked( runCommand );
const mockReplaceElement = jest.mocked( replaceElement );
const mockGetContainer = jest.mocked( getContainer );
const mockLoadComponentsAssets = jest.mocked( loadComponentsAssets );

function createElement( overrides: Partial< V1ElementData > = {} ): V1ElementData {
	return {
		id: ELEMENT_ID,
		elType: 'widget',
		widgetType: 'heading',
		settings: {},
		elements: [],
		...overrides,
	} as V1ElementData;
}

function mockReplaceElementResult( instanceModel: Partial< V1ElementData > ) {
	mockReplaceElement.mockReturnValue( {
		id: INSTANCE_ID,
		model: { toJSON: () => instanceModel as V1ElementData },
	} as ReturnType< typeof replaceElement > );
}

describe( 'createUnpublishedComponent', () => {
	beforeEach( () => {
		jest.clearAllMocks();
		mockGetContainer.mockReturnValue( null );
	} );

	it( 'creates the component, saves, loads its assets, and returns ids', async () => {
		// Arrange
		const instanceModel = { id: INSTANCE_ID, widgetType: 'e-component' };
		mockReplaceElementResult( instanceModel );
		mockRunCommand.mockResolvedValue( undefined );
		mockLoadComponentsAssets.mockResolvedValue( undefined );

		// Act
		const result = await createUnpublishedComponent( {
			name: COMPONENT_NAME,
			element: createElement(),
			eventData: null,
			uid: COMPONENT_UID,
			executedBy: 'mcp_tool',
		} );

		// Assert
		expect( componentsActions.addUnpublished ).toHaveBeenCalledWith(
			expect.objectContaining( { uid: COMPONENT_UID, name: COMPONENT_NAME } )
		);
		expect( componentsActions.addCreatedThisSession ).toHaveBeenCalledWith( COMPONENT_UID );
		expect( mockRunCommand ).toHaveBeenCalledWith( 'document/save/auto' );
		expect( mockLoadComponentsAssets ).toHaveBeenCalledWith( [ instanceModel ] );
		expect( result ).toEqual( { uid: COMPONENT_UID, instanceId: INSTANCE_ID } );
	} );

	it( 'rolls back and rethrows when the save fails', async () => {
		// Arrange
		const saveError = new Error( 'save failed' );
		mockReplaceElementResult( { id: INSTANCE_ID } );
		mockRunCommand.mockRejectedValue( saveError );

		// Act & Assert
		await expect(
			createUnpublishedComponent( {
				name: COMPONENT_NAME,
				element: createElement(),
				eventData: null,
				uid: COMPONENT_UID,
				executedBy: 'user',
			} )
		).rejects.toBe( saveError );

		expect( componentsActions.removeUnpublished ).toHaveBeenCalledWith( COMPONENT_UID );
		expect( componentsActions.removeCreatedThisSession ).toHaveBeenCalledWith( COMPONENT_UID );
		expect( mockLoadComponentsAssets ).not.toHaveBeenCalled();
	} );

	it( 'still resolves successfully when loading assets fails', async () => {
		// Arrange
		mockReplaceElementResult( { id: INSTANCE_ID } );
		mockRunCommand.mockResolvedValue( undefined );
		mockLoadComponentsAssets.mockRejectedValue( new Error( 'load failed' ) );

		// Act
		const result = await createUnpublishedComponent( {
			name: COMPONENT_NAME,
			element: createElement(),
			eventData: null,
			uid: COMPONENT_UID,
			executedBy: 'mcp_tool',
		} );

		// Assert
		expect( result ).toEqual( { uid: COMPONENT_UID, instanceId: INSTANCE_ID } );
	} );
} );
