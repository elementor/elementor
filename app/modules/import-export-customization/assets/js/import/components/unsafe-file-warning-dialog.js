import {
	Button,
	Checkbox,
	Dialog,
	DialogActions,
	DialogContent,
	FormControlLabel,
	Stack,
	Typography,
} from '@elementor/ui';
import { AlertTriangleFilledIcon } from '@elementor/icons';
import { __ } from '@wordpress/i18n';
import PropTypes from 'prop-types';

export function UnsafeFileWarningDialog( { open, onClose, onConfirm, isDoNotShowAgainChecked, onDoNotShowAgainChange } ) {
	return (
		<Dialog open={ open } onClose={ onClose } maxWidth="xs" fullWidth>
			<DialogContent sx={ { pt: 2, pb: 1.5 } }>
				<Stack spacing={ 1.5 }>
					<Stack direction="row" spacing={ 1.5 } alignItems="flex-start">
						<AlertTriangleFilledIcon sx={ { color: 'warning.dark', fontSize: 24, flexShrink: 0 } } />
						<Typography variant="subtitle1" sx={ { fontWeight: 500 } }>
							{ __( 'Warning: JSON or ZIP files may be unsafe', 'elementor' ) }
						</Typography>
					</Stack>
					<Typography variant="body2" color="text.secondary">
						{ __( 'Uploading JSON or ZIP files from unknown sources can be harmful and put your site at risk. For maximum safety, upload only JSON or ZIP files from trusted sources.', 'elementor' ) }
					</Typography>
					<FormControlLabel
						control={
							<Checkbox
								checked={ isDoNotShowAgainChecked }
								onChange={ ( event ) => onDoNotShowAgainChange( !! event.target.checked ) }
							/>
						}
						label={ __( 'Do not show this message again', 'elementor' ) }
					/>
				</Stack>
			</DialogContent>
			<DialogActions sx={ { px: 3, pb: 2 } }>
				<Button onClick={ onClose } color="secondary" variant="text">
					{ __( 'Cancel', 'elementor' ) }
				</Button>
				<Button onClick={ onConfirm } variant="contained">
					{ __( 'Continue', 'elementor' ) }
				</Button>
			</DialogActions>
		</Dialog>
	);
}

UnsafeFileWarningDialog.propTypes = {
	open: PropTypes.bool.isRequired,
	onClose: PropTypes.func.isRequired,
	onConfirm: PropTypes.func.isRequired,
	isDoNotShowAgainChecked: PropTypes.bool.isRequired,
	onDoNotShowAgainChange: PropTypes.func.isRequired,
};
