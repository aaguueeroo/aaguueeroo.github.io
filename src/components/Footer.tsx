import {
  Box,
  Divider,
  IconButton,
  Typography,
  Button,
} from "@mui/material";
import { Theme, useTheme } from "@mui/material/styles";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import GitHubIcon from "@mui/icons-material/GitHub";
import TwitterIcon from "@mui/icons-material/X";
import LinkedInIcon from "@mui/icons-material/LinkedIn";
import { useNavigate } from "react-router-dom";
import { MaxWidths } from "../theme/constants";

/**
 * A picture that sits on top of the footer, like a room the links stand in. It ends in a flat
 * strip of `floor`, and the footer carries on below in that colour, so the footer grows downward
 * with its links while the picture keeps its height.
 */
export interface FooterScene {
  small: string;
  large: string;
  /** Width and height of `large`. */
  width: number;
  height: number;
  /** The flat colour at the picture's bottom edge. */
  floor: string;
}

const useStyles = (theme: Theme, scene?: FooterScene) => {
  // The pink of the theme is too faint on a floor; its darkest brown reads well on one.
  const hover = scene ? "primary.700" : theme.palette.primary.main;
  // Under a scene, phones and tablets centre the links below the picture.
  const align = scene ? { xs: "center", md: "flex-start" } : "flex-start";
  return {
  scene: {
    alignSelf: "stretch",
    display: "flex",
    flexDirection: "column",
  },
  picture: {
    height: scene ? `clamp(160px, ${(100 * scene.height) / scene.width}vw, 560px)` : 0,
    // Hides any sub-pixel gap between the picture and the floor below it.
    background: scene
      ? `linear-gradient(to bottom, transparent calc(100% - 8px), ${scene.floor} calc(100% - 8px))`
      : undefined,
    "& img": {
      display: "block",
      width: "100%",
      height: "100%",
      // Phones cut off the sides and keep the middle.
      objectFit: "cover",
      objectPosition: "50% 100%",
    },
  },
  footer: {
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: {
      xs: "32px 32px 32px 32px",   // much smaller on mobile
      sm: "48px 48px 48px 48px", // moderate on tablet
      md: "96px 160px 32px",     // original on desktop
    },
    gap: {
      xs: "16px",
      sm: "32px",
      md: "48px"
    },
    backgroundColor: scene ? scene.floor : theme.palette.grey[200], // This should match your #DEE2E6
    alignSelf: "stretch",
  },
  footerContent: {
    display: "flex",
    flexDirection: "column",
    gap: "48px",
    width: "100%",
    maxWidth: MaxWidths.layout,
  },
  socialRow: {
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: align,
    gap: "32px",
    width: "100%",
  },
  socialText: {
    fontWeight: "regular",
    color: theme.palette.secondary.main,
    fontSize: {
      xs: "1.2rem",
      sm: "1.3rem",
      md: "1.5rem",
    },
  },
  socialIcons: {
    display: "flex",
    flexDirection: "row",
    alignItems: "start",
    gap: "px",
  },
  icon: {
    color: theme.palette.secondary.main,
    transition: "all 0.3s ease-in-out",
    "&:hover": {
      color: hover,
      transform: "scale(1.1)",
    },
  },
  divider: {
    width: "100%",
    backgroundColor: theme.palette.secondary.main,
    opacity: 0.2,
    height: "1px",
  },
  buttonsContainer: {
    display: "flex",
    flexDirection: "column",
    alignItems: align,
    gap: "16px",
    width: "100%",
  },
  textButton: {
    justifyContent: "flex-start",
    padding: "8px 0",
    color: theme.palette.secondary.main,
    fontWeight: "regular",
    fontSize: {
      xs: "1.125rem",
      sm: "1.25rem",
      md: "1.375rem",
    },
    lineHeight: "1.0",
    textTransform: "none",
    "&:hover": {
      backgroundColor: "transparent",
      color: hover,
      "& .MuiSvgIcon-root": {
        transform: "translateX(4px)",
      },
    },
    "& .MuiSvgIcon-root": {
      transition: "transform 0.3s ease-in-out",
    },
  },
  copyright: {
    width: "100%",
    textAlign: "center",
    color: theme.palette.secondary.main,
    // 0.7 is too faint on a floor; 0.8 keeps it above 4.5:1.
    opacity: scene ? 0.8 : 0.7,
  },
  };
};

interface FooterProps {
  hideSocialMedia?: boolean;
  /** A picture to put on top of the footer, for the pages that have one. */
  scene?: FooterScene;
}

export function Footer({ hideSocialMedia = false, scene }: FooterProps) {
  const theme = useTheme();
  const classes = useStyles(theme, scene);
  const navigate = useNavigate();

  const footer = (
    <Box sx={{
      ...classes.footer,
      padding: scene ? {
        xs: "8px 32px 32px",
        sm: "16px 48px 48px",
        md: "24px 160px 32px",
      } : hideSocialMedia ? {
        xs: "32px 32px 32px 32px",
        sm: "32px 48px 48px 48px",
        md: "48px 160px 32px",
      } : classes.footer.padding
    }}>
      <Box sx= {{
        ...classes.footerContent,
        gap: hideSocialMedia ? "32px" : "48px"
      }}>
        {!hideSocialMedia && (
          <>
            <Box sx={{ ...classes.socialRow }}>
              <Typography variant="subtitle2" sx={{ ...classes.socialText }}>
                Follow me
              </Typography>
              <Box sx={{ ...classes.socialIcons }}>
                <IconButton
                  href="https://github.com/aaguueeroo"
                  target="_blank"
                  sx={{ ...classes.icon }}
                >
                  <GitHubIcon />
                </IconButton>
                <IconButton
                  href="https://x.com/aaguueeroo"
                  target="_blank"
                  sx={{ ...classes.icon }}
                >
                  <TwitterIcon />
                </IconButton>
                <IconButton
                  href="https://www.linkedin.com/in/julia-aguero-fraguas/"
                  target="_blank"
                  sx={{ ...classes.icon }}
                >
                  <LinkedInIcon />
                </IconButton>
              </Box>
            </Box>

            <Divider sx={{ ...classes.divider }} />
          </>
        )}

        <Box sx={{ ...classes.buttonsContainer }}>
          <Button
            endIcon={<ArrowForwardIcon />}
            onClick={() => navigate('/')}
            sx={{ ...classes.textButton }}
          >
            Home
          </Button>
          <Button
            endIcon={<ArrowForwardIcon />}
            onClick={() => navigate('/build-your-app')}
            sx={{ ...classes.textButton }}
          >
            Build your app
          </Button>
          <Button
            endIcon={<ArrowForwardIcon />}
            onClick={() => navigate('/about')}
            sx={{ ...classes.textButton }}
          >
            About me
          </Button>
          <Button 
            endIcon={<ArrowForwardIcon />} 
            onClick={() => navigate('/portfolio')}
            sx={{ ...classes.textButton }}
          >
            Portfolio
          </Button>
          <Button 
            endIcon={<ArrowForwardIcon />} 
            onClick={() => navigate('/blog')}
            sx={{ ...classes.textButton }}
          >
            See blog
          </Button>
        </Box>

        <Typography variant="body2" sx={{ ...classes.copyright }}>
          © 2025 Julia Agüero Fraguas. All rights reserved.
        </Typography>
      </Box>
    </Box>
  );

  if (!scene) return footer;

  return (
    <Box component="footer" sx={classes.scene}>
      <Box sx={classes.picture} aria-hidden>
        <img
          src={scene.large}
          srcSet={`${scene.small} ${scene.width / 2}w, ${scene.large} ${scene.width}w`}
          sizes="100vw"
          width={scene.width}
          height={scene.height}
          alt=""
          loading="lazy"
          decoding="async"
        />
      </Box>
      {footer}
    </Box>
  );
}
