import { useContext } from 'react';
import PropTypes from 'prop-types';
import { OnboardingContext } from '../../context/context';
import Grid from 'elementor-app/ui/grid/grid';
import Notice from '../notice';
import FooterButtons from './footer-buttons';

export default function PageContentLayout( props ) {
	const { state } = useContext( OnboardingContext );

	const printNotices = () => {
		return (
			<>
				{ props.noticeState && <Notice noticeState={ props.noticeState } /> }
				{ state.proNotice && <Notice noticeState={ state.proNotice } /> }
			</>
		);
	};

	return (
		<>
			<Grid container alignItems="center" justify="space-between" className="e-onboarding__page-content">
				<div className="e-onboarding__page-content-start">
					<h1 className="e-onboarding__page-content-section-title">
						{ props.title }
						{ props.secondLineTitle && <><br />{ props.secondLineTitle }</> }
					</h1>
					<div className="e-onboarding__page-content-section-text">
						{ props.children }
					</div>
				</div>
				{ props.image && (
					<div className="e-onboarding__page-content-end">
						<img src={ props.image } alt="Information" />
					</div>
				) }
			</Grid>
			{ props.noticeState &&
				<div className="e-onboarding__notice-container">
					{ props.noticeState || state.proNotice
						? printNotices()
						: <div className="e-onboarding__notice-empty-spacer" /> }
				</div>
			}
			<FooterButtons actionButton={ props.actionButton } skipButton={ props.skipButton } backButton={ props.backButton } pageId={ props.pageId } backButtonDisabled={ props.backButtonDisabled } />
		</>
	);
}

PageContentLayout.propTypes = {
	title: PropTypes.string,
	secondLineTitle: PropTypes.string,
	children: PropTypes.any,
	image: PropTypes.string,
	actionButton: PropTypes.object,
	skipButton: PropTypes.object,
	backButton: PropTypes.bool,
	pageId: PropTypes.string,
	backButtonDisabled: PropTypes.bool,
	noticeState: PropTypes.any,
};
