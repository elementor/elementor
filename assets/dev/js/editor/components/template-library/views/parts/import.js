import FilesUploadHandler from '../../../../utils/files-upload-handler';
import { showJsonUploadWarningMessageIfNeeded } from 'elementor-utils/json-upload-warning-message';
import { showGlobalStylesDialog } from './global-styles-dialog';
import { CODE_EFFECTS_IMPORT, requestZipImportOptions, showCodeEffectsImportDialog } from '../../../../utils/zip-code-effects-import';

var TemplateLibraryImportView;

TemplateLibraryImportView = Marionette.ItemView.extend( {
	tagName: 'main',

	template: '#tmpl-elementor-template-library-import',

	id: 'elementor-template-library-import',

	ui: {
		uploadForm: '#elementor-template-library-import-form',
		fileInput: '#elementor-template-library-import-form-input',
		icon: '.elementor-template-library-blank-icon i',
	},

	events: {
		'change @ui.fileInput': 'onFileInputChange',
	},

	droppedFiles: null,

	submitForm() {
		let file;

		if ( this.droppedFiles ) {
			file = this.droppedFiles[ 0 ];

			this.droppedFiles = null;
		} else {
			file = this.ui.fileInput[ 0 ].files[ 0 ];

			this.ui.uploadForm[ 0 ].reset();
		}

		const fileReader = new FileReader();

		fileReader.onload = ( event ) => this.importTemplate( file.name, event.target.result.replace( /^[^,]+,/, '' ) );

		fileReader.readAsDataURL( file );
	},

	getSuccessMessage( count ) {
		/* Translators: 1: Number of templates */
		const message = sprintf( __( 'You successfully imported %1$d template(s).', 'elementor' ), count );

		if ( ! this.codeEffectsLeftOut ) {
			return message;
		}

		return `${ message } ${ __( 'Interactions that run custom code were left out.', 'elementor' ) }`;
	},

	async importTemplate( fileName, fileData ) {
		this.codeEffectsLeftOut = false;

		const layout = elementor.templates.layout;
		const activeSource = elementor.templates.getFilter( 'source' );

		this.options = {
			data: {
				fileName,
				fileData,
				source: activeSource,
			},
			success: ( successData ) => {
				elementor.templates.clearLastRemovedItems();
				elementor.templates.getTemplatesCollection().add( successData );
				elementor.templates.setToastConfig( {
					show: true,
					options: {
						message: this.getSuccessMessage( successData.length ),
						position: {
							my: 'right bottom',
							at: 'right-10 bottom-10',
							of: '#elementor-template-library-modal .dialog-lightbox-widget-content',
						},
					},
				} );

				$e.route( 'library/templates/my-templates' );
				elementor.templates.triggerQuotaUpdate();
				elementor.templates.eventManager.sendTemplateImportEvent( {
					library_type: activeSource,
					file_type: fileName.split( '.' ).pop(),
					template_count: successData.length,
				} );
			},
			error: ( errorData ) => {
				elementor.templates.showErrorDialog( errorData );

				layout.showImportView();
			},
			complete: () => {
				layout.hideLoadingView();
			},
		};

		await showJsonUploadWarningMessageIfNeeded( {
			introductionMap: window.elementor.config.user.introduction,
			IntroductionClass: window.elementorModules.editor.utils.Introduction,
		} );

		if ( fileName.endsWith( '.json' ) ) {
			try {
				const jsonContent = JSON.parse( atob( fileData ) );
				if ( elementor.templates.hasGlobalStyles( jsonContent ) ) {
					try {
						const { mode } = await showGlobalStylesDialog();
						this.options.data.import_mode = mode;
					} catch ( e ) {
						return;
					}
				}
			} catch ( parseError ) {
				console.warn( 'Failed to parse template JSON for global styles check:', parseError ); // eslint-disable-line no-console
			}
		}

		if ( fileName.endsWith( '.zip' ) ) {
			try {
				await this.resolveZipImportOptions();
			} catch ( e ) {
				return;
			}
		}

		if ( ! elementorCommon.config.filesUpload.unfilteredFiles ) {
			const enableUnfilteredFilesModal = FilesUploadHandler.getUnfilteredFilesNotEnabledImportTemplateDialog( () => this.sendImportRequest() );

			enableUnfilteredFilesModal.show();
		} else {
			this.sendImportRequest();
		}
	},

	async resolveZipImportOptions() {
		const importOptions = await requestZipImportOptions( this.options.data );

		if ( ! importOptions ) {
			return;
		}

		if ( importOptions.has_global_styles ) {
			const { mode } = await showGlobalStylesDialog();
			this.options.data.import_mode = mode;
		}

		if ( importOptions.has_code_effects ) {
			const decision = await showCodeEffectsImportDialog( { canAuthor: importOptions.can_author_code_effects } );
			this.options.data.code_effects = decision;
			this.codeEffectsLeftOut = CODE_EFFECTS_IMPORT !== decision;
		}
	},

	sendImportRequest() {
		elementorCommon.ajax.addRequest( 'import_template', this.options );

		elementor.templates.layout.showLoadingView();
	},

	onRender() {
		this.ui.uploadForm.on( {
			'drag dragstart dragend dragover dragenter dragleave drop': this.onFormActions.bind( this ),
			dragenter: this.onFormDragEnter.bind( this ),
			'dragleave drop': this.onFormDragLeave.bind( this ),
			drop: this.onFormDrop.bind( this ),
		} );

		this.resolveIcon();

		elementor.templates.eventManager.sendPageViewEvent( {
			location: elementorCommon.eventsManager.config.secondaryLocations.templateLibrary.importModal,
		} );
	},

	resolveIcon() {
		const activeSource = elementor.templates.getFilter( 'source' ) || 'local';

		const className = 'local' === activeSource ? 'eicon-library-upload' : 'eicon-library-import';

		this.ui.icon.removeClass().addClass( className );
	},

	onFormActions( event ) {
		event.preventDefault();
		event.stopPropagation();
	},

	onFormDragEnter() {
		this.ui.uploadForm.addClass( 'elementor-drag-over' );
	},

	onFormDragLeave( event ) {
		if ( jQuery( event.relatedTarget ).closest( this.ui.uploadForm ).length ) {
			return;
		}

		this.ui.uploadForm.removeClass( 'elementor-drag-over' );
	},

	onFormDrop( event ) {
		this.droppedFiles = event.originalEvent.dataTransfer.files;

		this.submitForm();
	},

	onFileInputChange() {
		this.submitForm();
	},
} );

module.exports = TemplateLibraryImportView;
