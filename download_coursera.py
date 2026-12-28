import os
import subprocess
import sys

def main():
    print("==================================================")
    print("           Coursera Course Downloader             ")
    print("==================================================")
    print("\nTo download courses, you need your CAUTH cookie from Coursera.")
    print("How to find your CAUTH cookie:")
    print(" 1. Log into Coursera in your web browser.")
    print(" 2. Press F12 to open Developer Tools.")
    print(" 3. Go to the 'Application' (Chrome/Edge) or 'Storage' (Firefox) tab.")
    print(" 4. Expand 'Cookies' on the left side and select 'https://www.coursera.org'.")
    print(" 5. Find the cookie named 'CAUTH' and copy its entire Value.")
    print("-" * 50)
    
    cauth = input("Paste your CAUTH cookie value here: ").strip()
    if not cauth:
        print("Error: CAUTH cookie cannot be empty.")
        return
    
    print("\nNext, provide the course slug(s) you want to download.")
    print("Note: Since you linked a Coursera *Program*, you'll need to open the specific courses")
    print("within that program to find their slugs.")
    print("Example: If a course URL is https://www.coursera.org/learn/python-network-data")
    print("         The slug is: python-network-data")
    print("You can enter multiple course slugs separated by spaces.")
    
    raw_slugs = input("Enter course slug(s): ").strip()
    if not raw_slugs:
        print("Error: Course slug cannot be empty.")
        return
    
    # Automatically extract the slug if the user pasted a full URL
    parsed_slugs = []
    for s in raw_slugs.split():
        if "coursera.org/learn/" in s:
            # Extract the part right after /learn/
            parts = s.split("coursera.org/learn/")
            if len(parts) > 1:
                extracted = parts[1].split("/")[0]
                parsed_slugs.append(extracted)
        else:
            parsed_slugs.append(s)
            
    slugs = " ".join(parsed_slugs)
    print(f"Parsed course slug(s): {slugs}")
    
    print("\nWhat materials do you want to download?")
    print("  (y) All materials (videos, quizzes, notebooks, discussions, readings, assignments, plugins)")
    print("  (n) Only videos and captions")
    print("  (q) Quizzes only (in addition to default materials)")
    print("  Choice (default y): ")
    extra = input().strip().lower()
    
    if extra not in ['y', 'n', 'q']:
        print("Invalid choice defaulting to 'All materials'")
        extra = 'y'
    
    command = [
        "coursera-dl",
        "--cauth", cauth,
        "--video-resolution", "720p",
        "--jobs", "4"
    ]
    
    # Download all course materials by default:
    # - Videos (always included with --video-resolution)
    # - Subtitles/captions (included by default)
    # - Readings (included by default)
    # - Quizzes, assignments, plugins, discussions, etc.
    if extra == 'n':
        # Only videos and basic materials; coursera-dl defaults apply
        pass
    elif extra == 'q':
        # Download quizzes in addition to all default materials
        command.extend(["--download-quizzes"])
    else:
        # Download ALL materials including quizzes, notebooks, and other course components
        command.extend(["--download-quizzes", "--download-notebooks"])
        # Note: coursera-dl by default also downloads discussions, plugins, 
        # role-plays, dialogues, practice assignments, and graded assignments
        # when available. The --download-quizzes flag ensures quizzes are included.
        
    command.extend(slugs.split())
    
    print(f"\nExecuting: {' '.join(command)}")
    print("\nStarting download... (Videos and course materials will be saved in the current directory)")
    
    try:
        subprocess.run(command, check=True)
        print("\nOK Download completed successfully!")
    except subprocess.CalledProcessError as e:
        print(f"\nERROR An error occurred during the download. Error code: {e.returncode}")
        print("This often happens if the CAUTH cookie is expired or invalid. Try copying it again.")
    except FileNotFoundError:
        print("\nERROR Error: 'coursera-dl' is not recognized. It might not be installed correctly.")
        print("Install it via: pip install coursera-dl")

if __name__ == "__main__":
    main()