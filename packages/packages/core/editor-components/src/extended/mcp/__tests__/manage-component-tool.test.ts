import { getCurrentDocument } from '@elementor/editor-documents';
import {
	getContainer,
	getElementType,
	getWidgetsCache,
	type V1Element,
	type V1ElementData,
} from '@elementor/editor-elements';
import { __privateRunCommand as runCommand } from '@elementor/editor-v1-adapters';
import { AxiosError, httpService } from '@elementor/http-client';

import { apiClient } from '../../../api';
import { componentsSelectors } from '../../../store/selectors';
import { createUnpublishedComponent } from '../../store/actions/create-unpublished-component';
import { ERROR_MESSAGES, handleManageComponent } from '../manage-component-tool';

jest.mock( '@elementor/editor-elements' );
jest.mock( '@elementor/editor-documents', () => ( {
	getCurrentDocument: jest.fn().mockReturnValue( { id: 77, isSaving: false } ),
	getV1DocumentsManager: jest.fn().mockReturnValue( {
		request: jest.fn().mockResolvedValue( null ),
	} ),
} ) );
jest.mock( '@elementor/editor-mcp', () => ( {
	getMCPByDomain: () => ( { addTool: jest.fn( ( config ) => config ) } ),
	toolPrompts: () => ( {
		description: jest.fn().mockReturnThis(),
		parameter: jest.fn().mockReturnThis(),
		example: jest.fn().mockReturnThis(),
		instruction: jest.fn().mockReturnThis(),
		prompt: jest.fn().mockReturnValue( '' ),
	} ),
} ) );
jest.mock( '../../store/actions/create-unpublished-component' );
jest.mock( '@elementor/editor-v1-adapters', () => ( {
	...jest.requireActual( '@elementor/editor-v1-adapters' ),
	__privateRunCommand: jest.fn(),
} ) );
jest.mock( '@elementor/http-client', () => ( {
	...jest.requireActual( '@elementor/http-client' ),
	httpService: jest.fn(),
} ) );
jest.mock( '../../../api', () => ( {
	apiClient: { validate: jest.fn() },
} ) );
jest.mock( '../../../store/selectors', () => ( {
	componentsSelectors: {
		getComponents: jest.fn(),
		getUnpublishedComponents: jest.fn(),
		getComponentByUid: jest.fn(),
	},
} ) );

const mockGetContainer = jest.mocked( getContainer );
const mockGetElementType = jest.mocked( getElementType );
const mockGetWidgetsCache = jest.mocked( getWidgetsCache );
const mockCreateUnpublishedComponent = jest.mocked( createUnpublishedComponent );
const mockApiClient = jest.mocked( apiClient );
const mockComponentsSelectors = jest.mocked( componentsSelectors );
const mockPost = jest.fn();

type MockContainer = Pick< V1Element, 'id' | 'model' >;

const TEST_ELEMENT_ID = 'test-element-123';
const TEST_CHILD_ELEMENT_ID = 'child-element-456';
const TEST_COMPONENT_NAME = 'My Test Component';
const TEST_COMPONENT_UID = 'component-1234567890-abc123';
const VALID_ELEMENT_TYPES = [ 'e-div-block', 'e-flexbox', 'e-tabs' ];

describe( 'manage-component-tool handler', () => {
	beforeEach( () => {
		jest.clearAllMocks();

		jest.mocked( getCurrentDocument ).mockReturnValue( { id: 77, isSaving: false } as never );
		mockApiClient.validate = jest.fn().mockResolvedValue( { valid: true } );
		jest.mocked( httpService ).mockReturnValue( { post: mockPost } as unknown as ReturnType< typeof httpService > );
		mockPost.mockRejectedValue( createProxyError( 'dry_run_unsupported', 'Dry run is not supported.' ) );
		mockComponentsSelectors.getComponents.mockReturnValue( [] );
		mockComponentsSelectors.getUnpublishedComponents.mockReturnValue( [] );

		mockGetWidgetsCache.mockReturnValue( {
			'e-div-block': {
				propsSchema: {},
				atomic_props_schema: true,
				show_in_panel: true,
				elType: 'container',
			},
			'e-flexbox': {
				propsSchema: {},
				atomic_props_schema: true,
				show_in_panel: true,
				elType: 'container',
			},
			'e-tabs': {
				propsSchema: {},
				atomic_props_schema: true,
				show_in_panel: true,
				elType: 'container',
			},
		} as unknown as ReturnType< typeof getWidgetsCache > );
	} );

	describe( 'get action', () => {
		it( 'should throw when component_uid is missing', async () => {
			await expect( handleManageComponent( { action: 'get' } ) ).rejects.toThrow(
				ERROR_MESSAGES.MISSING_COMPONENT_UID
			);
		} );

		it( 'should throw when component is not found', async () => {
			mockComponentsSelectors.getComponentByUid.mockReturnValue( undefined as never );

			await expect( handleManageComponent( { action: 'get', component_uid: 'missing-uid' } ) ).rejects.toThrow(
				ERROR_MESSAGES.COMPONENT_NOT_FOUND( 'missing-uid' )
			);
		} );

		it( 'should return published component details', async () => {
			mockComponentsSelectors.getComponentByUid.mockReturnValue( {
				uid: 'uid-1',
				name: 'Feature Card',
				id: 42,
				overridableProps: { props: {}, groups: { items: {}, order: [] } },
			} as never );

			const result = await handleManageComponent( { action: 'get', component_uid: 'uid-1' } );

			expect( result ).toEqual( {
				status: 'ok',
				component: {
					uid: 'uid-1',
					name: 'Feature Card',
					status: 'published',
					id: 42,
					overridableProps: { props: {}, groups: { items: {}, order: [] } },
				},
			} );
		} );

		it( 'should return unpublished component details', async () => {
			mockComponentsSelectors.getComponentByUid.mockReturnValue( {
				uid: 'uid-2',
				name: 'Draft Hero',
				elements: [],
			} as never );

			const result = await handleManageComponent( { action: 'get', component_uid: 'uid-2' } );

			expect( result ).toEqual( {
				status: 'ok',
				component: {
					uid: 'uid-2',
					name: 'Draft Hero',
					status: 'unpublished',
					id: undefined,
					overridableProps: undefined,
					elements: undefined,
				},
			} );
		} );
	} );

	describe( 'save action through the server dry run', () => {
		const SERVER_UID = 'component-server-uid';
		const SERVER_ROOT_ID = 'server-root-id';
		const SERVER_CHILD_ID = 'server-child-id';
		const SERVER_OVERRIDABLE_PROPS = {
			props: {
				heading_text: {
					overrideKey: 'heading_text',
					label: 'Heading Text',
					elementId: SERVER_CHILD_ID,
					propKey: 'text',
					elType: 'widget',
					widgetType: 'e-heading',
					originValue: null,
					groupId: 'group-1',
				},
			},
			groups: {
				items: { 'group-1': { id: 'group-1', label: 'Default', props: [ 'heading_text' ] } },
				order: [ 'group-1' ],
			},
		};

		it( 'should create the unpublished component from the server dry run result', async () => {
			// Arrange
			mockGetContainer.mockReturnValue( createMockContainer( 'e-flexbox' ) as V1Element );
			mockCreateUnpublishedComponent.mockResolvedValue( { uid: SERVER_UID, instanceId: '123' } );
			const serverRoot = {
				id: SERVER_ROOT_ID,
				elType: 'e-flexbox',
				settings: {},
				elements: [ { id: SERVER_CHILD_ID, elType: 'widget', widgetType: 'e-heading', settings: {} } ],
			};
			mockPost.mockResolvedValue( {
				data: {
					data: {
						success: true,
						dry_run: true,
						uid: SERVER_UID,
						title: TEST_COMPONENT_NAME,
						publish_status: 'publish',
						elements: [ serverRoot ],
						settings: { overridable_props: SERVER_OVERRIDABLE_PROPS },
					},
				},
			} );

			// Act
			const result = await handleManageComponent( {
				action: 'save',
				element_id: TEST_ELEMENT_ID,
				component_name: TEST_COMPONENT_NAME,
				overridable_props: {
					props: {
						heading_text: { elementId: TEST_CHILD_ELEMENT_ID, propKey: 'text', label: 'Heading Text' },
					},
				},
			} );

			// Assert
			expect( mockPost ).toHaveBeenCalledWith( 'elementor/v1/mcp-proxy', {
				tool: 'manage-component',
				input: {
					action: 'create',
					dry_run: true,
					title: TEST_COMPONENT_NAME,
					source_post_id: 77,
					element_id: TEST_ELEMENT_ID,
					overridable_props: {
						heading_text: {
							target: TEST_CHILD_ELEMENT_ID,
							prop_key: 'text',
							label: 'Heading Text',
							group: undefined,
						},
					},
				},
			} );
			expect( mockApiClient.validate ).not.toHaveBeenCalled();
			expect( mockCreateUnpublishedComponent ).toHaveBeenCalledWith( {
				name: TEST_COMPONENT_NAME,
				element: { ...serverRoot, id: TEST_ELEMENT_ID },
				eventData: null,
				uid: SERVER_UID,
				overridableProps: SERVER_OVERRIDABLE_PROPS,
				executedBy: 'mcp_tool',
			} );
			expect( result ).toEqual( {
				status: 'ok',
				message: `Component "${ TEST_COMPONENT_NAME }" created successfully.`,
				component_uid: SERVER_UID,
			} );
		} );

		it( 'should autosave before requesting the server dry run', async () => {
			// Arrange
			mockGetContainer.mockReturnValue( createMockContainer( 'e-flexbox' ) as V1Element );
			mockCreateUnpublishedComponent.mockResolvedValue( { uid: TEST_COMPONENT_UID, instanceId: '123' } );

			// Act
			await handleManageComponent( {
				action: 'save',
				element_id: TEST_ELEMENT_ID,
				component_name: TEST_COMPONENT_NAME,
			} );

			// Assert
			const autosaveOrder = jest.mocked( runCommand ).mock.invocationCallOrder[ 0 ];
			expect( runCommand ).toHaveBeenCalledWith( 'document/save/auto' );
			expect( autosaveOrder ).toBeLessThan( mockPost.mock.invocationCallOrder[ 0 ] );
		} );

		it( 'should slugify overridable prop keys before sending them to the server', async () => {
			// Arrange
			mockGetContainer.mockReturnValue( createMockContainer( 'e-flexbox' ) as V1Element );
			mockCreateUnpublishedComponent.mockResolvedValue( { uid: SERVER_UID, instanceId: '123' } );
			mockPost.mockResolvedValue( {
				data: {
					data: {
						success: true,
						dry_run: true,
						uid: SERVER_UID,
						title: TEST_COMPONENT_NAME,
						elements: [ { id: SERVER_ROOT_ID, elType: 'e-flexbox', settings: {}, elements: [] } ],
						settings: { overridable_props: SERVER_OVERRIDABLE_PROPS },
					},
				},
			} );

			// Act
			await handleManageComponent( {
				action: 'save',
				element_id: TEST_ELEMENT_ID,
				component_name: TEST_COMPONENT_NAME,
				overridable_props: {
					props: {
						heroTitle: { elementId: TEST_CHILD_ELEMENT_ID, propKey: 'text', label: 'Hero Title' },
						'Hero Title': { elementId: TEST_CHILD_ELEMENT_ID, propKey: 'tag', label: 'Hero Tag' },
					},
				},
			} );

			// Assert
			expect( mockPost ).toHaveBeenCalledWith(
				'elementor/v1/mcp-proxy',
				expect.objectContaining( {
					input: expect.objectContaining( {
						overridable_props: {
							herotitle: {
								target: TEST_CHILD_ELEMENT_ID,
								prop_key: 'text',
								label: 'Hero Title',
								group: undefined,
							},
							herotitle_2: {
								target: TEST_CHILD_ELEMENT_ID,
								prop_key: 'tag',
								label: 'Hero Tag',
								group: undefined,
							},
						},
					} ),
				} )
			);
		} );

		it( 'should apply the requested groups order to the server overridable props', async () => {
			// Arrange
			mockGetContainer.mockReturnValue( createMockContainer( 'e-flexbox' ) as V1Element );
			mockCreateUnpublishedComponent.mockResolvedValue( { uid: SERVER_UID, instanceId: '123' } );
			const serverOverridableProps = {
				props: SERVER_OVERRIDABLE_PROPS.props,
				groups: {
					items: {
						'group-default': { id: 'group-default', label: 'Default', props: [] },
						'group-content': { id: 'group-content', label: 'Content', props: [ 'heading_text' ] },
						'group-settings': { id: 'group-settings', label: 'Settings', props: [] },
					},
					order: [ 'group-default', 'group-content', 'group-settings' ],
				},
			};
			mockPost.mockResolvedValue( {
				data: {
					data: {
						success: true,
						dry_run: true,
						uid: SERVER_UID,
						title: TEST_COMPONENT_NAME,
						elements: [ { id: SERVER_ROOT_ID, elType: 'e-flexbox', settings: {}, elements: [] } ],
						settings: { overridable_props: serverOverridableProps },
					},
				},
			} );

			// Act
			await handleManageComponent( {
				action: 'save',
				element_id: TEST_ELEMENT_ID,
				component_name: TEST_COMPONENT_NAME,
				groups: [ 'Settings', 'Content' ],
				overridable_props: {
					props: {
						heading_text: {
							elementId: TEST_CHILD_ELEMENT_ID,
							propKey: 'text',
							label: 'Heading Text',
							group: 'Content',
						},
					},
				},
			} );

			// Assert
			expect( mockCreateUnpublishedComponent ).toHaveBeenCalledWith(
				expect.objectContaining( {
					overridableProps: expect.objectContaining( {
						groups: expect.objectContaining( {
							order: [ 'group-default', 'group-settings', 'group-content' ],
						} ),
					} ),
				} )
			);
		} );

		it( 'should retry autosave after an in-flight save finishes', async () => {
			// Arrange
			mockGetContainer.mockReturnValue( createMockContainer( 'e-flexbox' ) as V1Element );
			mockCreateUnpublishedComponent.mockResolvedValue( { uid: TEST_COMPONENT_UID, instanceId: '123' } );
			jest.mocked( runCommand )
				.mockRejectedValueOnce( 'Document already in save progress' )
				.mockResolvedValueOnce( 'Document is not changed' );

			// Act
			await handleManageComponent( {
				action: 'save',
				element_id: TEST_ELEMENT_ID,
				component_name: TEST_COMPONENT_NAME,
			} );

			// Assert
			expect( runCommand ).toHaveBeenCalledTimes( 2 );
			expect( mockPost ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'should fail fast when no document is open', async () => {
			// Arrange
			mockGetContainer.mockReturnValue( createMockContainer( 'e-flexbox' ) as V1Element );
			jest.mocked( getCurrentDocument ).mockReturnValueOnce( null );

			// Act & Assert
			await expect(
				handleManageComponent( {
					action: 'save',
					element_id: TEST_ELEMENT_ID,
					component_name: TEST_COMPONENT_NAME,
				} )
			).rejects.toThrow( ERROR_MESSAGES.NO_OPEN_DOCUMENT );
			expect( runCommand ).not.toHaveBeenCalled();
			expect( mockPost ).not.toHaveBeenCalled();
			expect( mockCreateUnpublishedComponent ).not.toHaveBeenCalled();
		} );

		it.each( [ 'dry_run_unsupported', 'unknown_tool', 'rest_no_route' ] )(
			'should fall back to the local build when the server returns %s',
			async ( code ) => {
				// Arrange
				mockGetContainer.mockReturnValue( createMockContainer( 'e-flexbox' ) as V1Element );
				mockCreateUnpublishedComponent.mockResolvedValue( { uid: TEST_COMPONENT_UID, instanceId: '123' } );
				mockPost.mockRejectedValue( createProxyError( code, 'Server dry run unavailable.' ) );

				// Act
				const result = await handleManageComponent( {
					action: 'save',
					element_id: TEST_ELEMENT_ID,
					component_name: TEST_COMPONENT_NAME,
				} );

				// Assert
				expect( mockPost ).toHaveBeenCalledTimes( 1 );
				expect( mockApiClient.validate ).toHaveBeenCalledTimes( 1 );
				expect( mockCreateUnpublishedComponent ).toHaveBeenCalledWith(
					expect.objectContaining( {
						element: expect.objectContaining( { id: TEST_ELEMENT_ID, elType: 'e-flexbox' } ),
						uid: expect.stringContaining( 'component-' ),
					} )
				);
				expect( result.status ).toBe( 'ok' );
			}
		);

		it( 'should surface other server errors without falling back', async () => {
			// Arrange
			mockGetContainer.mockReturnValue( createMockContainer( 'e-flexbox' ) as V1Element );
			mockPost.mockRejectedValue(
				createProxyError( 'components_validation_failed', 'Validation failed: duplicate title' )
			);

			// Act & Assert
			await expect(
				handleManageComponent( {
					action: 'save',
					element_id: TEST_ELEMENT_ID,
					component_name: TEST_COMPONENT_NAME,
				} )
			).rejects.toThrow( 'Validation failed: duplicate title' );
			expect( mockApiClient.validate ).not.toHaveBeenCalled();
			expect( mockCreateUnpublishedComponent ).not.toHaveBeenCalled();
		} );
	} );

	describe( 'save action', () => {
		it( 'should throw when element_id is missing', async () => {
			await expect(
				handleManageComponent( { action: 'save', component_name: TEST_COMPONENT_NAME } )
			).rejects.toThrow( ERROR_MESSAGES.MISSING_ELEMENT_ID );
		} );

		it( 'should throw when component_name is missing', async () => {
			await expect( handleManageComponent( { action: 'save', element_id: TEST_ELEMENT_ID } ) ).rejects.toThrow(
				ERROR_MESSAGES.MISSING_COMPONENT_NAME
			);
		} );

		describe( 'Success Cases', () => {
			it.each( VALID_ELEMENT_TYPES )(
				'should create component successfully for element type: %s',
				async ( elType ) => {
					mockGetContainer.mockReturnValue( createMockContainer( elType ) as V1Element );
					mockCreateUnpublishedComponent.mockReturnValue(
						Promise.resolve( { uid: TEST_COMPONENT_UID, instanceId: '123' } )
					);

					const result = await handleManageComponent( {
						action: 'save',
						element_id: TEST_ELEMENT_ID,
						component_name: TEST_COMPONENT_NAME,
						groups: [],
					} );

					expect( result ).toEqual( {
						status: 'ok',
						message: `Component "${ TEST_COMPONENT_NAME }" created successfully.`,
						component_uid: expect.stringContaining( 'component-' ),
					} );

					expect( mockApiClient.validate ).toHaveBeenCalledWith(
						expect.objectContaining( {
							items: expect.arrayContaining( [
								expect.objectContaining( {
									title: TEST_COMPONENT_NAME,
									elements: expect.arrayContaining( [ expect.objectContaining( { elType } ) ] ),
								} ),
							] ),
						} )
					);

					expect( mockCreateUnpublishedComponent ).toHaveBeenCalledWith( {
						name: TEST_COMPONENT_NAME,
						element: expect.objectContaining( { elType } ),
						eventData: null,
						uid: expect.any( String ),
						overridableProps: undefined,
						executedBy: 'mcp_tool',
					} );
				}
			);

			it( 'should create component with overridable_props successfully', async () => {
				const mockElementType = {
					propsSchema: {
						text: { type: 'string', default: 'Default Text' },
						tag: { type: 'string', default: 'h2' },
					},
				};

				mockGetContainer.mockReturnValue(
					createMockContainerWithChildren( 'e-flexbox', [
						{ id: TEST_CHILD_ELEMENT_ID, elType: 'widget', widgetType: 'e-heading', settings: {} },
					] ) as V1Element
				);
				mockGetElementType.mockReturnValue( mockElementType as unknown as ReturnType< typeof getElementType > );
				mockCreateUnpublishedComponent.mockReturnValue(
					Promise.resolve( { uid: TEST_COMPONENT_UID, instanceId: '123' } )
				);

				const result = await handleManageComponent( {
					action: 'save',
					element_id: TEST_ELEMENT_ID,
					component_name: TEST_COMPONENT_NAME,
					groups: [],
					overridable_props: {
						props: {
							heading_text: {
								elementId: TEST_CHILD_ELEMENT_ID,
								propKey: 'text',
								label: 'Heading Text',
							},
						},
					},
				} );

				expect( result ).toEqual( {
					status: 'ok',
					message: `Component "${ TEST_COMPONENT_NAME }" created successfully.`,
					component_uid: expect.stringContaining( 'component-' ),
				} );

				expect( mockApiClient.validate ).toHaveBeenCalledWith(
					expect.objectContaining( {
						items: expect.arrayContaining( [
							expect.objectContaining( {
								title: TEST_COMPONENT_NAME,
								settings: expect.objectContaining( {
									overridable_props: expect.objectContaining( {
										props: expect.any( Object ),
										groups: expect.any( Object ),
									} ),
								} ),
							} ),
						] ),
					} )
				);

				expect( mockCreateUnpublishedComponent ).toHaveBeenCalledWith( {
					name: TEST_COMPONENT_NAME,
					element: expect.objectContaining( { elType: 'e-flexbox' } ),
					eventData: null,
					uid: expect.any( String ),
					overridableProps: expect.objectContaining( {
						props: expect.any( Object ),
						groups: expect.any( Object ),
					} ),
					executedBy: 'mcp_tool',
				} );
			} );
		} );

		describe( 'Error Cases', () => {
			it( 'should throw error when element is not found', async () => {
				mockGetContainer.mockReturnValue( null );

				await expect(
					handleManageComponent( {
						action: 'save',
						element_id: 'non-existent-id',
						component_name: TEST_COMPONENT_NAME,
						groups: [],
					} )
				).rejects.toThrow( ERROR_MESSAGES.ELEMENT_NOT_FOUND );
				expect( mockApiClient.validate ).not.toHaveBeenCalled();
				expect( mockCreateUnpublishedComponent ).not.toHaveBeenCalled();
			} );

			it( 'should throw error when element type is not valid', async () => {
				const invalidElType = 'e-button';
				mockGetContainer.mockReturnValue( createMockContainer( invalidElType ) as V1Element );

				await expect(
					handleManageComponent( {
						action: 'save',
						element_id: TEST_ELEMENT_ID,
						component_name: TEST_COMPONENT_NAME,
					} )
				).rejects.toThrow( ERROR_MESSAGES.ELEMENT_NOT_ONE_OF_TYPES( VALID_ELEMENT_TYPES ) );
				expect( mockApiClient.validate ).not.toHaveBeenCalled();
				expect( mockCreateUnpublishedComponent ).not.toHaveBeenCalled();
			} );

			it( 'should throw error when element is locked', async () => {
				mockGetContainer.mockReturnValue( createMockContainer( 'e-flexbox', { isLocked: true } ) as V1Element );

				await expect(
					handleManageComponent( {
						action: 'save',
						element_id: TEST_ELEMENT_ID,
						component_name: TEST_COMPONENT_NAME,
					} )
				).rejects.toThrow( ERROR_MESSAGES.ELEMENT_IS_LOCKED );
				expect( mockApiClient.validate ).not.toHaveBeenCalled();
				expect( mockCreateUnpublishedComponent ).not.toHaveBeenCalled();
			} );

			it( 'should throw error when validation fails with duplicate title', async () => {
				mockGetContainer.mockReturnValue( createMockContainer( 'e-flexbox' ) as V1Element );
				const duplicateTitleError = new AxiosError( 'Request failed' );
				( duplicateTitleError as never as { response: { data: { message: string } } } ).response = {
					data: { message: "Validation failed: Component title 'My Test Component' is duplicated." },
				};
				mockApiClient.validate = jest.fn().mockRejectedValue( duplicateTitleError );

				await expect(
					handleManageComponent( {
						action: 'save',
						element_id: TEST_ELEMENT_ID,
						component_name: TEST_COMPONENT_NAME,
					} )
				).rejects.toThrow( "Validation failed: Component title 'My Test Component' is duplicated." );
				expect( mockApiClient.validate ).toHaveBeenCalled();
				expect( mockCreateUnpublishedComponent ).not.toHaveBeenCalled();
			} );

			it( 'should throw error when validation fails with invalid overridable_props', async () => {
				const mockElementType = {
					propsSchema: {
						text: { type: 'string', default: 'Default Text' },
					},
				};

				mockGetContainer.mockReturnValue(
					createMockContainerWithChildren( 'e-flexbox', [
						{ id: TEST_CHILD_ELEMENT_ID, elType: 'widget', widgetType: 'e-heading', settings: {} },
					] ) as V1Element
				);
				mockGetElementType.mockReturnValue( mockElementType as unknown as ReturnType< typeof getElementType > );
				const invalidOverridablePropsError = new AxiosError( 'Request failed' );
				( invalidOverridablePropsError as never as { response: { data: { message: string } } } ).response = {
					data: { message: 'Validation failed for overridable_props: Invalid prop structure' },
				};
				mockApiClient.validate = jest.fn().mockRejectedValue( invalidOverridablePropsError );

				await expect(
					handleManageComponent( {
						action: 'save',
						element_id: TEST_ELEMENT_ID,
						component_name: TEST_COMPONENT_NAME,
						overridable_props: {
							props: {
								heading_text: {
									elementId: TEST_CHILD_ELEMENT_ID,
									propKey: 'text',
									label: 'Heading Text',
								},
							},
						},
					} )
				).rejects.toThrow( 'Validation failed for overridable_props: Invalid prop structure' );
				expect( mockApiClient.validate ).toHaveBeenCalled();
				expect( mockCreateUnpublishedComponent ).not.toHaveBeenCalled();
			} );

			it( 'should throw error when child element is not found for overridable_props', async () => {
				mockGetContainer.mockReturnValue( createMockContainer( 'e-flexbox' ) as V1Element );

				await expect(
					handleManageComponent( {
						action: 'save',
						element_id: TEST_ELEMENT_ID,
						component_name: TEST_COMPONENT_NAME,
						overridable_props: {
							props: {
								heading_text: {
									elementId: 'non-existent-child-id',
									propKey: 'text',
									label: 'Heading Text',
								},
							},
						},
					} )
				).rejects.toThrow( 'Element with ID "non-existent-child-id" not found in component' );
				expect( mockApiClient.validate ).not.toHaveBeenCalled();
				expect( mockCreateUnpublishedComponent ).not.toHaveBeenCalled();
			} );

			it( 'should throw error when propKey does not exist in element schema', async () => {
				const mockElementType = {
					propsSchema: {
						text: { type: 'string', default: 'Default Text' },
					},
				};

				mockGetContainer.mockReturnValue(
					createMockContainerWithChildren( 'e-flexbox', [
						{ id: TEST_CHILD_ELEMENT_ID, elType: 'widget', widgetType: 'e-heading', settings: {} },
					] ) as V1Element
				);
				mockGetElementType.mockReturnValue( mockElementType as unknown as ReturnType< typeof getElementType > );

				await expect(
					handleManageComponent( {
						action: 'save',
						element_id: TEST_ELEMENT_ID,
						component_name: TEST_COMPONENT_NAME,
						overridable_props: {
							props: {
								heading_invalid: {
									elementId: TEST_CHILD_ELEMENT_ID,
									propKey: 'nonExistentProp',
									label: 'Invalid Prop',
								},
							},
						},
					} )
				).rejects.toThrow(
					`Property "nonExistentProp" does not exist in element "${ TEST_CHILD_ELEMENT_ID }" (type: e-heading). Available properties: text`
				);
				expect( mockApiClient.validate ).not.toHaveBeenCalled();
				expect( mockCreateUnpublishedComponent ).not.toHaveBeenCalled();
			} );

			it( 'should throw error when element type does not have propsSchema', async () => {
				mockGetContainer.mockReturnValue(
					createMockContainerWithChildren( 'e-flexbox', [
						{ id: TEST_CHILD_ELEMENT_ID, elType: 'widget', widgetType: 'e-heading', settings: {} },
					] ) as V1Element
				);
				mockGetElementType.mockReturnValue( null );

				await expect(
					handleManageComponent( {
						action: 'save',
						element_id: TEST_ELEMENT_ID,
						component_name: TEST_COMPONENT_NAME,
						overridable_props: {
							props: {
								heading_text: {
									elementId: TEST_CHILD_ELEMENT_ID,
									propKey: 'text',
									label: 'Heading Text',
								},
							},
						},
					} )
				).rejects.toThrow(
					'Element type "e-heading" is not atomic or does not have a settings schema. Cannot expose property "text" for element'
				);
				expect( mockApiClient.validate ).not.toHaveBeenCalled();
				expect( mockCreateUnpublishedComponent ).not.toHaveBeenCalled();
			} );
		} );
	} );
} );

function createMockContainer( elType: string, elementOverrides: Record< string, unknown > = {} ): MockContainer {
	const elementData: V1ElementData = {
		id: TEST_ELEMENT_ID,
		elType,
		settings: {},
		elements: [],
		...elementOverrides,
	};

	return {
		id: TEST_ELEMENT_ID,
		model: {
			get: ( key: string ) => {
				if ( key === 'elType' ) {
					return elType;
				}
				return elementData[ key as keyof typeof elementData ];
			},
			set: jest.fn(),
			toJSON: () => elementData,
		},
	} as MockContainer;
}

function createMockContainerWithChildren(
	elType: string,
	children: Array< Partial< V1ElementData > > = [],
	elementOverrides: Record< string, unknown > = {}
): MockContainer {
	const elementData: V1ElementData = {
		id: TEST_ELEMENT_ID,
		elType,
		settings: {},
		elements: children as V1ElementData[],
		...elementOverrides,
	};

	return {
		id: TEST_ELEMENT_ID,
		model: {
			get: ( key: string ) => {
				if ( key === 'elType' ) {
					return elType;
				}
				return elementData[ key as keyof typeof elementData ];
			},
			set: jest.fn(),
			toJSON: () => elementData,
		},
	} as MockContainer;
}

function createProxyError( code: string, message: string ) {
	const error = new AxiosError( message );
	error.response = { data: { code, message } } as AxiosError[ 'response' ];

	return error;
}
