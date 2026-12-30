export const KIBIT_CSS = `/* kibit optional vanilla stylesheet */
.kibit,
.pixagent {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 0;
  user-select: none;
  -webkit-user-select: none;
  transition: transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
}

.kibit[data-interactive="true"],
.pixagent[data-interactive="true"] {
  cursor: pointer;
}

.kibit[data-interactive="true"]:hover,
.pixagent[data-interactive="true"]:hover {
  transform: translateY(-2px);
}

.kibit[data-interactive="true"]:active,
.pixagent[data-interactive="true"]:active {
  transform: scale(0.95);
}

.kibit svg,
.pixagent svg {
  display: block;
  overflow: visible;
}
`;

export const PIXAGENTS_CSS = KIBIT_CSS;
